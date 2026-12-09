//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/finance_collection_provider_reconcile_intent_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_collection_provider_reconcile_result_dto.g.dart';

/// FinanceCollectionProviderReconcileResultDto
///
/// Properties:
/// * [intent]
/// * [conclusive] - True only for settled or failed without an evidence conflict; otherwise still indeterminate
@BuiltValue()
abstract class FinanceCollectionProviderReconcileResultDto
    implements
        Built<
          FinanceCollectionProviderReconcileResultDto,
          FinanceCollectionProviderReconcileResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent')
  FinanceCollectionProviderReconcileIntentDto get intent;

  /// True only for settled or failed without an evidence conflict; otherwise still indeterminate
  @BuiltValueField(wireName: r'conclusive')
  bool get conclusive;

  FinanceCollectionProviderReconcileResultDto._();

  factory FinanceCollectionProviderReconcileResultDto([
    void updates(FinanceCollectionProviderReconcileResultDtoBuilder b),
  ]) = _$FinanceCollectionProviderReconcileResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceCollectionProviderReconcileResultDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceCollectionProviderReconcileResultDto>
  get serializer => _$FinanceCollectionProviderReconcileResultDtoSerializer();
}

class _$FinanceCollectionProviderReconcileResultDtoSerializer
    implements
        PrimitiveSerializer<FinanceCollectionProviderReconcileResultDto> {
  @override
  final Iterable<Type> types = const [
    FinanceCollectionProviderReconcileResultDto,
    _$FinanceCollectionProviderReconcileResultDto,
  ];

  @override
  final String wireName = r'FinanceCollectionProviderReconcileResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceCollectionProviderReconcileResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent';
    yield serializers.serialize(
      object.intent,
      specifiedType: const FullType(
        FinanceCollectionProviderReconcileIntentDto,
      ),
    );
    yield r'conclusive';
    yield serializers.serialize(
      object.conclusive,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceCollectionProviderReconcileResultDto object, {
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
    required FinanceCollectionProviderReconcileResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceCollectionProviderReconcileIntentDto,
                    ),
                  )
                  as FinanceCollectionProviderReconcileIntentDto;
          result.intent.replace(valueDes);
          break;
        case r'conclusive':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.conclusive = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceCollectionProviderReconcileResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceCollectionProviderReconcileResultDtoBuilder();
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
