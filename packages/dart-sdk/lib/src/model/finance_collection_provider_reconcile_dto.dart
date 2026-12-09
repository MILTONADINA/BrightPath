//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_collection_provider_reconcile_dto.g.dart';

/// FinanceCollectionProviderReconcileDto
///
/// Properties:
/// * [intentId] - Client reconcile intent id (sent again as Idempotency-Key)
@BuiltValue()
abstract class FinanceCollectionProviderReconcileDto
    implements
        Built<
          FinanceCollectionProviderReconcileDto,
          FinanceCollectionProviderReconcileDtoBuilder
        > {
  /// Client reconcile intent id (sent again as Idempotency-Key)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  FinanceCollectionProviderReconcileDto._();

  factory FinanceCollectionProviderReconcileDto([
    void updates(FinanceCollectionProviderReconcileDtoBuilder b),
  ]) = _$FinanceCollectionProviderReconcileDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceCollectionProviderReconcileDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceCollectionProviderReconcileDto> get serializer =>
      _$FinanceCollectionProviderReconcileDtoSerializer();
}

class _$FinanceCollectionProviderReconcileDtoSerializer
    implements PrimitiveSerializer<FinanceCollectionProviderReconcileDto> {
  @override
  final Iterable<Type> types = const [
    FinanceCollectionProviderReconcileDto,
    _$FinanceCollectionProviderReconcileDto,
  ];

  @override
  final String wireName = r'FinanceCollectionProviderReconcileDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceCollectionProviderReconcileDto object, {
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
    FinanceCollectionProviderReconcileDto object, {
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
    required FinanceCollectionProviderReconcileDtoBuilder result,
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
  FinanceCollectionProviderReconcileDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceCollectionProviderReconcileDtoBuilder();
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
