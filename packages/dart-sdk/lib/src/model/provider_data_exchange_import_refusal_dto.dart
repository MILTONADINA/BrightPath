//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/provider_data_exchange_import_correction_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'provider_data_exchange_import_refusal_dto.g.dart';

/// ProviderDataExchangeImportRefusalDto
///
/// Properties:
/// * [intentId]
/// * [kind]
/// * [persisted] - Always false: nothing is posted or stored
/// * [corrections]
@BuiltValue()
abstract class ProviderDataExchangeImportRefusalDto
    implements
        Built<
          ProviderDataExchangeImportRefusalDto,
          ProviderDataExchangeImportRefusalDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'kind')
  ProviderDataExchangeImportRefusalDtoKindEnum get kind;
  // enum kindEnum {  exam_result,  identity_result,  ledger_entry,  };

  /// Always false: nothing is posted or stored
  @BuiltValueField(wireName: r'persisted')
  bool get persisted;

  @BuiltValueField(wireName: r'corrections')
  BuiltList<ProviderDataExchangeImportCorrectionDto> get corrections;

  ProviderDataExchangeImportRefusalDto._();

  factory ProviderDataExchangeImportRefusalDto([
    void updates(ProviderDataExchangeImportRefusalDtoBuilder b),
  ]) = _$ProviderDataExchangeImportRefusalDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProviderDataExchangeImportRefusalDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProviderDataExchangeImportRefusalDto> get serializer =>
      _$ProviderDataExchangeImportRefusalDtoSerializer();
}

class _$ProviderDataExchangeImportRefusalDtoSerializer
    implements PrimitiveSerializer<ProviderDataExchangeImportRefusalDto> {
  @override
  final Iterable<Type> types = const [
    ProviderDataExchangeImportRefusalDto,
    _$ProviderDataExchangeImportRefusalDto,
  ];

  @override
  final String wireName = r'ProviderDataExchangeImportRefusalDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProviderDataExchangeImportRefusalDto object, {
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
        ProviderDataExchangeImportRefusalDtoKindEnum,
      ),
    );
    yield r'persisted';
    yield serializers.serialize(
      object.persisted,
      specifiedType: const FullType(bool),
    );
    yield r'corrections';
    yield serializers.serialize(
      object.corrections,
      specifiedType: const FullType(BuiltList, [
        FullType(ProviderDataExchangeImportCorrectionDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProviderDataExchangeImportRefusalDto object, {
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
    required ProviderDataExchangeImportRefusalDtoBuilder result,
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
                      ProviderDataExchangeImportRefusalDtoKindEnum,
                    ),
                  )
                  as ProviderDataExchangeImportRefusalDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'persisted':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.persisted = valueDes;
          break;
        case r'corrections':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ProviderDataExchangeImportCorrectionDto),
                    ]),
                  )
                  as BuiltList<ProviderDataExchangeImportCorrectionDto>;
          result.corrections.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProviderDataExchangeImportRefusalDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProviderDataExchangeImportRefusalDtoBuilder();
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

class ProviderDataExchangeImportRefusalDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'exam_result')
  static const ProviderDataExchangeImportRefusalDtoKindEnum examResult =
      _$providerDataExchangeImportRefusalDtoKindEnum_examResult;
  @BuiltValueEnumConst(wireName: r'identity_result')
  static const ProviderDataExchangeImportRefusalDtoKindEnum identityResult =
      _$providerDataExchangeImportRefusalDtoKindEnum_identityResult;
  @BuiltValueEnumConst(wireName: r'ledger_entry')
  static const ProviderDataExchangeImportRefusalDtoKindEnum ledgerEntry =
      _$providerDataExchangeImportRefusalDtoKindEnum_ledgerEntry;

  static Serializer<ProviderDataExchangeImportRefusalDtoKindEnum>
  get serializer => _$providerDataExchangeImportRefusalDtoKindEnumSerializer;

  const ProviderDataExchangeImportRefusalDtoKindEnum._(String name)
    : super(name);

  static BuiltSet<ProviderDataExchangeImportRefusalDtoKindEnum> get values =>
      _$providerDataExchangeImportRefusalDtoKindEnumValues;
  static ProviderDataExchangeImportRefusalDtoKindEnum valueOf(String name) =>
      _$providerDataExchangeImportRefusalDtoKindEnumValueOf(name);
}
