//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_obligation_batch_resume_dto.g.dart';

/// FinanceObligationBatchResumeDto
///
/// Properties:
/// * [intentId] - Client intent id of this resume
@BuiltValue()
abstract class FinanceObligationBatchResumeDto
    implements
        Built<
          FinanceObligationBatchResumeDto,
          FinanceObligationBatchResumeDtoBuilder
        > {
  /// Client intent id of this resume
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  FinanceObligationBatchResumeDto._();

  factory FinanceObligationBatchResumeDto([
    void updates(FinanceObligationBatchResumeDtoBuilder b),
  ]) = _$FinanceObligationBatchResumeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceObligationBatchResumeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceObligationBatchResumeDto> get serializer =>
      _$FinanceObligationBatchResumeDtoSerializer();
}

class _$FinanceObligationBatchResumeDtoSerializer
    implements PrimitiveSerializer<FinanceObligationBatchResumeDto> {
  @override
  final Iterable<Type> types = const [
    FinanceObligationBatchResumeDto,
    _$FinanceObligationBatchResumeDto,
  ];

  @override
  final String wireName = r'FinanceObligationBatchResumeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceObligationBatchResumeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceObligationBatchResumeDto object, {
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
    required FinanceObligationBatchResumeDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceObligationBatchResumeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceObligationBatchResumeDtoBuilder();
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
