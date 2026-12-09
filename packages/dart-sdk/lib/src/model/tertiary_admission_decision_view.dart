//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_admission_decision_view.g.dart';

/// TertiaryAdmissionDecisionView
///
/// Properties:
/// * [id]
/// * [caseId]
/// * [baseVersion]
/// * [outcome]
/// * [noticeRef]
/// * [appealUntil]
/// * [offerExpiresAt]
/// * [replayed]
@BuiltValue()
abstract class TertiaryAdmissionDecisionView
    implements
        Built<
          TertiaryAdmissionDecisionView,
          TertiaryAdmissionDecisionViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'case_id')
  String get caseId;

  @BuiltValueField(wireName: r'base_version')
  int get baseVersion;

  @BuiltValueField(wireName: r'outcome')
  String get outcome;

  @BuiltValueField(wireName: r'notice_ref')
  String get noticeRef;

  @BuiltValueField(wireName: r'appeal_until')
  DateTime get appealUntil;

  @BuiltValueField(wireName: r'offer_expires_at')
  DateTime? get offerExpiresAt;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  TertiaryAdmissionDecisionView._();

  factory TertiaryAdmissionDecisionView([
    void updates(TertiaryAdmissionDecisionViewBuilder b),
  ]) = _$TertiaryAdmissionDecisionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryAdmissionDecisionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryAdmissionDecisionView> get serializer =>
      _$TertiaryAdmissionDecisionViewSerializer();
}

class _$TertiaryAdmissionDecisionViewSerializer
    implements PrimitiveSerializer<TertiaryAdmissionDecisionView> {
  @override
  final Iterable<Type> types = const [
    TertiaryAdmissionDecisionView,
    _$TertiaryAdmissionDecisionView,
  ];

  @override
  final String wireName = r'TertiaryAdmissionDecisionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryAdmissionDecisionView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'case_id';
    yield serializers.serialize(
      object.caseId,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(int),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(String),
    );
    yield r'notice_ref';
    yield serializers.serialize(
      object.noticeRef,
      specifiedType: const FullType(String),
    );
    yield r'appeal_until';
    yield serializers.serialize(
      object.appealUntil,
      specifiedType: const FullType(DateTime),
    );
    yield r'offer_expires_at';
    yield object.offerExpiresAt == null
        ? null
        : serializers.serialize(
            object.offerExpiresAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryAdmissionDecisionView object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required TertiaryAdmissionDecisionViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'case_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.caseId = valueDes;
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.baseVersion = valueDes;
          break;
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.outcome = valueDes;
          break;
        case r'notice_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.noticeRef = valueDes;
          break;
        case r'appeal_until':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.appealUntil = valueDes;
          break;
        case r'offer_expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.offerExpiresAt = valueDes;
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryAdmissionDecisionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryAdmissionDecisionViewBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}
