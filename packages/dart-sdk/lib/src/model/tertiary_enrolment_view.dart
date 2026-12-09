//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_enrolment_view.g.dart';

/// TertiaryEnrolmentView
///
/// Properties:
/// * [id]
/// * [caseId]
/// * [learnerRef]
/// * [state]
/// * [admissionNumber] - Null while the admission number format policy is pending
/// * [identifierPending]
/// * [replayed]
@BuiltValue()
abstract class TertiaryEnrolmentView
    implements Built<TertiaryEnrolmentView, TertiaryEnrolmentViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'case_id')
  String get caseId;

  @BuiltValueField(wireName: r'learner_ref')
  String get learnerRef;

  @BuiltValueField(wireName: r'state')
  String get state;

  /// Null while the admission number format policy is pending
  @BuiltValueField(wireName: r'admission_number')
  String? get admissionNumber;

  @BuiltValueField(wireName: r'identifier_pending')
  bool get identifierPending;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  TertiaryEnrolmentView._();

  factory TertiaryEnrolmentView([
    void updates(TertiaryEnrolmentViewBuilder b),
  ]) = _$TertiaryEnrolmentView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryEnrolmentViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryEnrolmentView> get serializer =>
      _$TertiaryEnrolmentViewSerializer();
}

class _$TertiaryEnrolmentViewSerializer
    implements PrimitiveSerializer<TertiaryEnrolmentView> {
  @override
  final Iterable<Type> types = const [
    TertiaryEnrolmentView,
    _$TertiaryEnrolmentView,
  ];

  @override
  final String wireName = r'TertiaryEnrolmentView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryEnrolmentView object, {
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
    yield r'learner_ref';
    yield serializers.serialize(
      object.learnerRef,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
    yield r'admission_number';
    yield object.admissionNumber == null
        ? null
        : serializers.serialize(
            object.admissionNumber,
            specifiedType: const FullType.nullable(String),
          );
    yield r'identifier_pending';
    yield serializers.serialize(
      object.identifierPending,
      specifiedType: const FullType(bool),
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
    TertiaryEnrolmentView object, {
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
    required TertiaryEnrolmentViewBuilder result,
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
        case r'learner_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerRef = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.state = valueDes;
          break;
        case r'admission_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.admissionNumber = valueDes;
          break;
        case r'identifier_pending':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.identifierPending = valueDes;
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
  TertiaryEnrolmentView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryEnrolmentViewBuilder();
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
