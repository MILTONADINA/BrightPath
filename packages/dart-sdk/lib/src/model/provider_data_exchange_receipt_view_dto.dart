//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/provider_data_exchange_correction_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'provider_data_exchange_receipt_view_dto.g.dart';

/// ProviderDataExchangeReceiptViewDto
///
/// Properties:
/// * [id]
/// * [kind]
/// * [externalReference]
/// * [corrections]
/// * [receivedAt]
/// * [recordedAt]
@BuiltValue()
abstract class ProviderDataExchangeReceiptViewDto
    implements
        Built<
          ProviderDataExchangeReceiptViewDto,
          ProviderDataExchangeReceiptViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'kind')
  ProviderDataExchangeReceiptViewDtoKindEnum get kind;
  // enum kindEnum {  accepted,  rejected,  correction_required,  };

  @BuiltValueField(wireName: r'external_reference')
  String? get externalReference;

  @BuiltValueField(wireName: r'corrections')
  BuiltList<ProviderDataExchangeCorrectionDto> get corrections;

  @BuiltValueField(wireName: r'received_at')
  DateTime get receivedAt;

  @BuiltValueField(wireName: r'recorded_at')
  DateTime get recordedAt;

  ProviderDataExchangeReceiptViewDto._();

  factory ProviderDataExchangeReceiptViewDto([
    void updates(ProviderDataExchangeReceiptViewDtoBuilder b),
  ]) = _$ProviderDataExchangeReceiptViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProviderDataExchangeReceiptViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProviderDataExchangeReceiptViewDto> get serializer =>
      _$ProviderDataExchangeReceiptViewDtoSerializer();
}

class _$ProviderDataExchangeReceiptViewDtoSerializer
    implements PrimitiveSerializer<ProviderDataExchangeReceiptViewDto> {
  @override
  final Iterable<Type> types = const [
    ProviderDataExchangeReceiptViewDto,
    _$ProviderDataExchangeReceiptViewDto,
  ];

  @override
  final String wireName = r'ProviderDataExchangeReceiptViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProviderDataExchangeReceiptViewDto object, {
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
      specifiedType: const FullType(ProviderDataExchangeReceiptViewDtoKindEnum),
    );
    yield r'external_reference';
    yield object.externalReference == null
        ? null
        : serializers.serialize(
            object.externalReference,
            specifiedType: const FullType.nullable(String),
          );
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
      specifiedType: const FullType(DateTime),
    );
    yield r'recorded_at';
    yield serializers.serialize(
      object.recordedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProviderDataExchangeReceiptViewDto object, {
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
    required ProviderDataExchangeReceiptViewDtoBuilder result,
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
                    specifiedType: const FullType(
                      ProviderDataExchangeReceiptViewDtoKindEnum,
                    ),
                  )
                  as ProviderDataExchangeReceiptViewDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'external_reference':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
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
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.receivedAt = valueDes;
          break;
        case r'recorded_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.recordedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProviderDataExchangeReceiptViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProviderDataExchangeReceiptViewDtoBuilder();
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

class ProviderDataExchangeReceiptViewDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'accepted')
  static const ProviderDataExchangeReceiptViewDtoKindEnum accepted =
      _$providerDataExchangeReceiptViewDtoKindEnum_accepted;
  @BuiltValueEnumConst(wireName: r'rejected')
  static const ProviderDataExchangeReceiptViewDtoKindEnum rejected =
      _$providerDataExchangeReceiptViewDtoKindEnum_rejected;
  @BuiltValueEnumConst(wireName: r'correction_required')
  static const ProviderDataExchangeReceiptViewDtoKindEnum correctionRequired =
      _$providerDataExchangeReceiptViewDtoKindEnum_correctionRequired;

  static Serializer<ProviderDataExchangeReceiptViewDtoKindEnum>
  get serializer => _$providerDataExchangeReceiptViewDtoKindEnumSerializer;

  const ProviderDataExchangeReceiptViewDtoKindEnum._(String name) : super(name);

  static BuiltSet<ProviderDataExchangeReceiptViewDtoKindEnum> get values =>
      _$providerDataExchangeReceiptViewDtoKindEnumValues;
  static ProviderDataExchangeReceiptViewDtoKindEnum valueOf(String name) =>
      _$providerDataExchangeReceiptViewDtoKindEnumValueOf(name);
}
