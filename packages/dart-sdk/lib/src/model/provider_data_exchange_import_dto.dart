//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/provider_data_exchange_import_record_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'provider_data_exchange_import_dto.g.dart';

/// ProviderDataExchangeImportDto
///
/// Properties:
/// * [intentId] - Client intent; a replay returns the original refusal without a second audit fact
/// * [connection]
/// * [kind]
/// * [records]
@BuiltValue()
abstract class ProviderDataExchangeImportDto
    implements
        Built<
          ProviderDataExchangeImportDto,
          ProviderDataExchangeImportDtoBuilder
        > {
  /// Client intent; a replay returns the original refusal without a second audit fact
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'connection')
  String get connection;

  @BuiltValueField(wireName: r'kind')
  ProviderDataExchangeImportDtoKindEnum get kind;
  // enum kindEnum {  exam_result,  identity_result,  ledger_entry,  };

  @BuiltValueField(wireName: r'records')
  BuiltList<ProviderDataExchangeImportRecordDto> get records;

  ProviderDataExchangeImportDto._();

  factory ProviderDataExchangeImportDto([
    void updates(ProviderDataExchangeImportDtoBuilder b),
  ]) = _$ProviderDataExchangeImportDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProviderDataExchangeImportDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProviderDataExchangeImportDto> get serializer =>
      _$ProviderDataExchangeImportDtoSerializer();
}

class _$ProviderDataExchangeImportDtoSerializer
    implements PrimitiveSerializer<ProviderDataExchangeImportDto> {
  @override
  final Iterable<Type> types = const [
    ProviderDataExchangeImportDto,
    _$ProviderDataExchangeImportDto,
  ];

  @override
  final String wireName = r'ProviderDataExchangeImportDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProviderDataExchangeImportDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'connection';
    yield serializers.serialize(
      object.connection,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(ProviderDataExchangeImportDtoKindEnum),
    );
    yield r'records';
    yield serializers.serialize(
      object.records,
      specifiedType: const FullType(BuiltList, [
        FullType(ProviderDataExchangeImportRecordDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProviderDataExchangeImportDto object, {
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
    required ProviderDataExchangeImportDtoBuilder result,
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
        case r'connection':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.connection = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ProviderDataExchangeImportDtoKindEnum,
                    ),
                  )
                  as ProviderDataExchangeImportDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'records':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ProviderDataExchangeImportRecordDto),
                    ]),
                  )
                  as BuiltList<ProviderDataExchangeImportRecordDto>;
          result.records.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProviderDataExchangeImportDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProviderDataExchangeImportDtoBuilder();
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

class ProviderDataExchangeImportDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'exam_result')
  static const ProviderDataExchangeImportDtoKindEnum examResult =
      _$providerDataExchangeImportDtoKindEnum_examResult;
  @BuiltValueEnumConst(wireName: r'identity_result')
  static const ProviderDataExchangeImportDtoKindEnum identityResult =
      _$providerDataExchangeImportDtoKindEnum_identityResult;
  @BuiltValueEnumConst(wireName: r'ledger_entry')
  static const ProviderDataExchangeImportDtoKindEnum ledgerEntry =
      _$providerDataExchangeImportDtoKindEnum_ledgerEntry;

  static Serializer<ProviderDataExchangeImportDtoKindEnum> get serializer =>
      _$providerDataExchangeImportDtoKindEnumSerializer;

  const ProviderDataExchangeImportDtoKindEnum._(String name) : super(name);

  static BuiltSet<ProviderDataExchangeImportDtoKindEnum> get values =>
      _$providerDataExchangeImportDtoKindEnumValues;
  static ProviderDataExchangeImportDtoKindEnum valueOf(String name) =>
      _$providerDataExchangeImportDtoKindEnumValueOf(name);
}
