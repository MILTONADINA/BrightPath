//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_quiz_journey_reconcile_dto.g.dart';

/// LmsQuizJourneyReconcileDto
///
/// Properties:
/// * [organizationId]
/// * [intentId]
@BuiltValue()
abstract class LmsQuizJourneyReconcileDto
    implements
        Built<LmsQuizJourneyReconcileDto, LmsQuizJourneyReconcileDtoBuilder> {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  LmsQuizJourneyReconcileDto._();

  factory LmsQuizJourneyReconcileDto([
    void updates(LmsQuizJourneyReconcileDtoBuilder b),
  ]) = _$LmsQuizJourneyReconcileDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsQuizJourneyReconcileDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsQuizJourneyReconcileDto> get serializer =>
      _$LmsQuizJourneyReconcileDtoSerializer();
}

class _$LmsQuizJourneyReconcileDtoSerializer
    implements PrimitiveSerializer<LmsQuizJourneyReconcileDto> {
  @override
  final Iterable<Type> types = const [
    LmsQuizJourneyReconcileDto,
    _$LmsQuizJourneyReconcileDto,
  ];

  @override
  final String wireName = r'LmsQuizJourneyReconcileDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsQuizJourneyReconcileDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsQuizJourneyReconcileDto object, {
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
    required LmsQuizJourneyReconcileDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsQuizJourneyReconcileDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsQuizJourneyReconcileDtoBuilder();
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
