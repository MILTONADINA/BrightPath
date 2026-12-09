//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_adjustments_aid_appeal_dto.g.dart';

/// FinanceAdjustmentsAidAppealDto
///
/// Properties:
/// * [intentId]
/// * [decisionId]
/// * [grounds]
/// * [evidenceRefs]
@BuiltValue()
abstract class FinanceAdjustmentsAidAppealDto
    implements
        Built<
          FinanceAdjustmentsAidAppealDto,
          FinanceAdjustmentsAidAppealDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'decision_id')
  String get decisionId;

  @BuiltValueField(wireName: r'grounds')
  String get grounds;

  @BuiltValueField(wireName: r'evidence_refs')
  BuiltList<String> get evidenceRefs;

  FinanceAdjustmentsAidAppealDto._();

  factory FinanceAdjustmentsAidAppealDto([
    void updates(FinanceAdjustmentsAidAppealDtoBuilder b),
  ]) = _$FinanceAdjustmentsAidAppealDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceAdjustmentsAidAppealDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceAdjustmentsAidAppealDto> get serializer =>
      _$FinanceAdjustmentsAidAppealDtoSerializer();
}

class _$FinanceAdjustmentsAidAppealDtoSerializer
    implements PrimitiveSerializer<FinanceAdjustmentsAidAppealDto> {
  @override
  final Iterable<Type> types = const [
    FinanceAdjustmentsAidAppealDto,
    _$FinanceAdjustmentsAidAppealDto,
  ];

  @override
  final String wireName = r'FinanceAdjustmentsAidAppealDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceAdjustmentsAidAppealDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'decision_id';
    yield serializers.serialize(
      object.decisionId,
      specifiedType: const FullType(String),
    );
    yield r'grounds';
    yield serializers.serialize(
      object.grounds,
      specifiedType: const FullType(String),
    );
    yield r'evidence_refs';
    yield serializers.serialize(
      object.evidenceRefs,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceAdjustmentsAidAppealDto object, {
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
    required FinanceAdjustmentsAidAppealDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'decision_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.decisionId = valueDes;
          break;
        case r'grounds':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.grounds = valueDes;
          break;
        case r'evidence_refs':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.evidenceRefs.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceAdjustmentsAidAppealDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceAdjustmentsAidAppealDtoBuilder();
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
