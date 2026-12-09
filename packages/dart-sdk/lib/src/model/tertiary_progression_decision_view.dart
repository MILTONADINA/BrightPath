//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_progression_decision_view.g.dart';

/// TertiaryProgressionDecisionView
///
/// Properties:
/// * [id]
/// * [kind]
/// * [outcomeCode]
/// * [versionNo]
/// * [supersedesId]
/// * [noticeRef]
/// * [appealUntil]
/// * [supportStart]
/// * [supportEnd]
/// * [replayed]
@BuiltValue()
abstract class TertiaryProgressionDecisionView
    implements
        Built<
          TertiaryProgressionDecisionView,
          TertiaryProgressionDecisionViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'kind')
  String get kind;

  @BuiltValueField(wireName: r'outcome_code')
  String get outcomeCode;

  @BuiltValueField(wireName: r'version_no')
  int get versionNo;

  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  @BuiltValueField(wireName: r'notice_ref')
  String get noticeRef;

  @BuiltValueField(wireName: r'appeal_until')
  DateTime get appealUntil;

  @BuiltValueField(wireName: r'support_start')
  Date? get supportStart;

  @BuiltValueField(wireName: r'support_end')
  Date? get supportEnd;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  TertiaryProgressionDecisionView._();

  factory TertiaryProgressionDecisionView([
    void updates(TertiaryProgressionDecisionViewBuilder b),
  ]) = _$TertiaryProgressionDecisionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryProgressionDecisionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryProgressionDecisionView> get serializer =>
      _$TertiaryProgressionDecisionViewSerializer();
}

class _$TertiaryProgressionDecisionViewSerializer
    implements PrimitiveSerializer<TertiaryProgressionDecisionView> {
  @override
  final Iterable<Type> types = const [
    TertiaryProgressionDecisionView,
    _$TertiaryProgressionDecisionView,
  ];

  @override
  final String wireName = r'TertiaryProgressionDecisionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryProgressionDecisionView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(String),
    );
    yield r'outcome_code';
    yield serializers.serialize(
      object.outcomeCode,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(int),
    );
    yield r'supersedes_id';
    yield object.supersedesId == null
        ? null
        : serializers.serialize(
            object.supersedesId,
            specifiedType: const FullType.nullable(String),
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
    yield r'support_start';
    yield object.supportStart == null
        ? null
        : serializers.serialize(
            object.supportStart,
            specifiedType: const FullType.nullable(Date),
          );
    yield r'support_end';
    yield object.supportEnd == null
        ? null
        : serializers.serialize(
            object.supportEnd,
            specifiedType: const FullType.nullable(Date),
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
    TertiaryProgressionDecisionView object, {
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
    required TertiaryProgressionDecisionViewBuilder result,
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
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.kind = valueDes;
          break;
        case r'outcome_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.outcomeCode = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.versionNo = valueDes;
          break;
        case r'supersedes_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supersedesId = valueDes;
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
        case r'support_start':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(Date),
                  )
                  as Date?;
          if (valueDes == null) continue;
          result.supportStart = valueDes;
          break;
        case r'support_end':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(Date),
                  )
                  as Date?;
          if (valueDes == null) continue;
          result.supportEnd = valueDes;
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
  TertiaryProgressionDecisionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryProgressionDecisionViewBuilder();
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
