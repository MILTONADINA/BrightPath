//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/provider_data_exchange_correction_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'provider_data_exchange_record_receipt_dto.g.dart';

/// ProviderDataExchangeRecordReceiptDto
///
/// Properties:
/// * [intentId] - Client intent; a replay returns the same receipt
/// * [kind]
/// * [externalReference]
/// * [corrections]
/// * [receivedAt]
@BuiltValue()
abstract class ProviderDataExchangeRecordReceiptDto
    implements
        Built<
          ProviderDataExchangeRecordReceiptDto,
          ProviderDataExchangeRecordReceiptDtoBuilder
        > {
  /// Client intent; a replay returns the same receipt
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'kind')
  ProviderDataExchangeRecordReceiptDtoKindEnum get kind;
  // enum kindEnum {  accepted,  rejected,  correction_required,  };

  @BuiltValueField(wireName: r'external_reference')
  String? get externalReference;

  @BuiltValueField(wireName: r'corrections')
  BuiltList<ProviderDataExchangeCorrectionDto> get corrections;

  @BuiltValueField(wireName: r'received_at')
  String get receivedAt;

  ProviderDataExchangeRecordReceiptDto._();

  factory ProviderDataExchangeRecordReceiptDto([
    void updates(ProviderDataExchangeRecordReceiptDtoBuilder b),
  ]) = _$ProviderDataExchangeRecordReceiptDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProviderDataExchangeRecordReceiptDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProviderDataExchangeRecordReceiptDto> get serializer =>
      _$ProviderDataExchangeRecordReceiptDtoSerializer();
}

class _$ProviderDataExchangeRecordReceiptDtoSerializer
    implements PrimitiveSerializer<ProviderDataExchangeRecordReceiptDto> {
  @override
  final Iterable<Type> types = const [
    ProviderDataExchangeRecordReceiptDto,
    _$ProviderDataExchangeRecordReceiptDto,
  ];

  @override
  final String wireName = r'ProviderDataExchangeRecordReceiptDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProviderDataExchangeRecordReceiptDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(
        ProviderDataExchangeRecordReceiptDtoKindEnum,
      ),
    );
    if (object.externalReference != null) {
      yield r'external_reference';
      yield serializers.serialize(
        object.externalReference,
        specifiedType: const FullType(String),
      );
    }
    yield r'corrections';
    yield serializers.serialize(
      object.corrections,
      specifiedType: const FullType(BuiltList, [
        FullType(ProviderDataExchangeCorrectionDto),
      ]),
    );
    yield r'received_at';
    yield serializers.serialize(
      object.receivedAt,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProviderDataExchangeRecordReceiptDto object, {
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
    required ProviderDataExchangeRecordReceiptDtoBuilder result,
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
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ProviderDataExchangeRecordReceiptDtoKindEnum,
                    ),
                  )
                  as ProviderDataExchangeRecordReceiptDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'external_reference':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.externalReference = valueDes;
          break;
        case r'corrections':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ProviderDataExchangeCorrectionDto),
                    ]),
                  )
                  as BuiltList<ProviderDataExchangeCorrectionDto>;
          result.corrections.replace(valueDes);
          break;
        case r'received_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.receivedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProviderDataExchangeRecordReceiptDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProviderDataExchangeRecordReceiptDtoBuilder();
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

class ProviderDataExchangeRecordReceiptDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'accepted')
  static const ProviderDataExchangeRecordReceiptDtoKindEnum accepted =
      _$providerDataExchangeRecordReceiptDtoKindEnum_accepted;
  @BuiltValueEnumConst(wireName: r'rejected')
  static const ProviderDataExchangeRecordReceiptDtoKindEnum rejected =
      _$providerDataExchangeRecordReceiptDtoKindEnum_rejected;
  @BuiltValueEnumConst(wireName: r'correction_required')
  static const ProviderDataExchangeRecordReceiptDtoKindEnum correctionRequired =
      _$providerDataExchangeRecordReceiptDtoKindEnum_correctionRequired;

  static Serializer<ProviderDataExchangeRecordReceiptDtoKindEnum>
  get serializer => _$providerDataExchangeRecordReceiptDtoKindEnumSerializer;

  const ProviderDataExchangeRecordReceiptDtoKindEnum._(String name)
    : super(name);

  static BuiltSet<ProviderDataExchangeRecordReceiptDtoKindEnum> get values =>
      _$providerDataExchangeRecordReceiptDtoKindEnumValues;
  static ProviderDataExchangeRecordReceiptDtoKindEnum valueOf(String name) =>
      _$providerDataExchangeRecordReceiptDtoKindEnumValueOf(name);
}
