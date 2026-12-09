//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_collection_provider_intent_dto.g.dart';

/// FinanceCollectionProviderIntentDto
///
/// Properties:
/// * [intentId] - Client intent id (ZERO_OR_ONE charge effect)
/// * [catalogueOperationId] - Admitted provider catalogue_operation_id
/// * [invoiceId] - Obligation (invoice) id
@BuiltValue()
abstract class FinanceCollectionProviderIntentDto
    implements
        Built<
          FinanceCollectionProviderIntentDto,
          FinanceCollectionProviderIntentDtoBuilder
        > {
  /// Client intent id (ZERO_OR_ONE charge effect)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Admitted provider catalogue_operation_id
  @BuiltValueField(wireName: r'catalogue_operation_id')
  String get catalogueOperationId;

  /// Obligation (invoice) id
  @BuiltValueField(wireName: r'invoice_id')
  String get invoiceId;

  FinanceCollectionProviderIntentDto._();

  factory FinanceCollectionProviderIntentDto([
    void updates(FinanceCollectionProviderIntentDtoBuilder b),
  ]) = _$FinanceCollectionProviderIntentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceCollectionProviderIntentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceCollectionProviderIntentDto> get serializer =>
      _$FinanceCollectionProviderIntentDtoSerializer();
}

class _$FinanceCollectionProviderIntentDtoSerializer
    implements PrimitiveSerializer<FinanceCollectionProviderIntentDto> {
  @override
  final Iterable<Type> types = const [
    FinanceCollectionProviderIntentDto,
    _$FinanceCollectionProviderIntentDto,
  ];

  @override
  final String wireName = r'FinanceCollectionProviderIntentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceCollectionProviderIntentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'catalogue_operation_id';
    yield serializers.serialize(
      object.catalogueOperationId,
      specifiedType: const FullType(String),
    );
    yield r'invoice_id';
    yield serializers.serialize(
      object.invoiceId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceCollectionProviderIntentDto object, {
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
    required FinanceCollectionProviderIntentDtoBuilder result,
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
        case r'catalogue_operation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.catalogueOperationId = valueDes;
          break;
        case r'invoice_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.invoiceId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceCollectionProviderIntentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceCollectionProviderIntentDtoBuilder();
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
