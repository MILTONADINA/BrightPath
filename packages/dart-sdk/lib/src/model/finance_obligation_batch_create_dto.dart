//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_obligation_batch_create_dto.g.dart';

/// FinanceObligationBatchCreateDto
///
/// Properties:
/// * [intentId] - Client intent id; a retry resumes the same frozen batch
/// * [feePolicyVersionId] - A PUBLISHED fee-policy version; a draft can never issue
/// * [termId] - Term of the version academic year; omit for year-wide
@BuiltValue()
abstract class FinanceObligationBatchCreateDto
    implements
        Built<
          FinanceObligationBatchCreateDto,
          FinanceObligationBatchCreateDtoBuilder
        > {
  /// Client intent id; a retry resumes the same frozen batch
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// A PUBLISHED fee-policy version; a draft can never issue
  @BuiltValueField(wireName: r'fee_policy_version_id')
  String get feePolicyVersionId;

  /// Term of the version academic year; omit for year-wide
  @BuiltValueField(wireName: r'term_id')
  String? get termId;

  FinanceObligationBatchCreateDto._();

  factory FinanceObligationBatchCreateDto([
    void updates(FinanceObligationBatchCreateDtoBuilder b),
  ]) = _$FinanceObligationBatchCreateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceObligationBatchCreateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceObligationBatchCreateDto> get serializer =>
      _$FinanceObligationBatchCreateDtoSerializer();
}

class _$FinanceObligationBatchCreateDtoSerializer
    implements PrimitiveSerializer<FinanceObligationBatchCreateDto> {
  @override
  final Iterable<Type> types = const [
    FinanceObligationBatchCreateDto,
    _$FinanceObligationBatchCreateDto,
  ];

  @override
  final String wireName = r'FinanceObligationBatchCreateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceObligationBatchCreateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'fee_policy_version_id';
    yield serializers.serialize(
      object.feePolicyVersionId,
      specifiedType: const FullType(String),
    );
    if (object.termId != null) {
      yield r'term_id';
      yield serializers.serialize(
        object.termId,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceObligationBatchCreateDto object, {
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
    required FinanceObligationBatchCreateDtoBuilder result,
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
        case r'fee_policy_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.feePolicyVersionId = valueDes;
          break;
        case r'term_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.termId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceObligationBatchCreateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceObligationBatchCreateDtoBuilder();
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
