//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'provider_data_exchange_import_record_dto.g.dart';

/// ProviderDataExchangeImportRecordDto
///
/// Properties:
/// * [matchBasis] - How the record names its subject. Only verified_identifier can ever be considered; a name or text reference never selects a learner.
/// * [externalId] - External identifier issued by the connection (required for verified_identifier); never echoed or logged
/// * [subjectReference] - Name or free-text reference carried by the file; never used to select a learner, never stored or logged
/// * [recordDate] - School-local calendar date of the record
/// * [values] - Result fields; never persisted, echoed or logged
@BuiltValue()
abstract class ProviderDataExchangeImportRecordDto
    implements
        Built<
          ProviderDataExchangeImportRecordDto,
          ProviderDataExchangeImportRecordDtoBuilder
        > {
  /// How the record names its subject. Only verified_identifier can ever be considered; a name or text reference never selects a learner.
  @BuiltValueField(wireName: r'match_basis')
  ProviderDataExchangeImportRecordDtoMatchBasisEnum get matchBasis;
  // enum matchBasisEnum {  verified_identifier,  name,  text_reference,  };

  /// External identifier issued by the connection (required for verified_identifier); never echoed or logged
  @BuiltValueField(wireName: r'external_id')
  String? get externalId;

  /// Name or free-text reference carried by the file; never used to select a learner, never stored or logged
  @BuiltValueField(wireName: r'subject_reference')
  String? get subjectReference;

  /// School-local calendar date of the record
  @BuiltValueField(wireName: r'record_date')
  String get recordDate;

  /// Result fields; never persisted, echoed or logged
  @BuiltValueField(wireName: r'values')
  BuiltMap<String, JsonObject?> get values;

  ProviderDataExchangeImportRecordDto._();

  factory ProviderDataExchangeImportRecordDto([
    void updates(ProviderDataExchangeImportRecordDtoBuilder b),
  ]) = _$ProviderDataExchangeImportRecordDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProviderDataExchangeImportRecordDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProviderDataExchangeImportRecordDto> get serializer =>
      _$ProviderDataExchangeImportRecordDtoSerializer();
}

class _$ProviderDataExchangeImportRecordDtoSerializer
    implements PrimitiveSerializer<ProviderDataExchangeImportRecordDto> {
  @override
  final Iterable<Type> types = const [
    ProviderDataExchangeImportRecordDto,
    _$ProviderDataExchangeImportRecordDto,
  ];

  @override
  final String wireName = r'ProviderDataExchangeImportRecordDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProviderDataExchangeImportRecordDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'match_basis';
    yield serializers.serialize(
      object.matchBasis,
      specifiedType: const FullType(
        ProviderDataExchangeImportRecordDtoMatchBasisEnum,
      ),
    );
    if (object.externalId != null) {
      yield r'external_id';
      yield serializers.serialize(
        object.externalId,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.subjectReference != null) {
      yield r'subject_reference';
      yield serializers.serialize(
        object.subjectReference,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'record_date';
    yield serializers.serialize(
      object.recordDate,
      specifiedType: const FullType(String),
    );
    yield r'values';
    yield serializers.serialize(
      object.values,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProviderDataExchangeImportRecordDto object, {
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
    required ProviderDataExchangeImportRecordDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'match_basis':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ProviderDataExchangeImportRecordDtoMatchBasisEnum,
                    ),
                  )
                  as ProviderDataExchangeImportRecordDtoMatchBasisEnum;
          result.matchBasis = valueDes;
          break;
        case r'external_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.externalId = valueDes;
          break;
        case r'subject_reference':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.subjectReference = valueDes;
          break;
        case r'record_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recordDate = valueDes;
          break;
        case r'values':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.values.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProviderDataExchangeImportRecordDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProviderDataExchangeImportRecordDtoBuilder();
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

class ProviderDataExchangeImportRecordDtoMatchBasisEnum extends EnumClass {
  /// How the record names its subject. Only verified_identifier can ever be considered; a name or text reference never selects a learner.
  @BuiltValueEnumConst(wireName: r'verified_identifier')
  static const ProviderDataExchangeImportRecordDtoMatchBasisEnum
  verifiedIdentifier =
      _$providerDataExchangeImportRecordDtoMatchBasisEnum_verifiedIdentifier;

  /// How the record names its subject. Only verified_identifier can ever be considered; a name or text reference never selects a learner.
  @BuiltValueEnumConst(wireName: r'name')
  static const ProviderDataExchangeImportRecordDtoMatchBasisEnum personName =
      _$providerDataExchangeImportRecordDtoMatchBasisEnum_personName;

  /// How the record names its subject. Only verified_identifier can ever be considered; a name or text reference never selects a learner.
  @BuiltValueEnumConst(wireName: r'text_reference')
  static const ProviderDataExchangeImportRecordDtoMatchBasisEnum textReference =
      _$providerDataExchangeImportRecordDtoMatchBasisEnum_textReference;

  static Serializer<ProviderDataExchangeImportRecordDtoMatchBasisEnum>
  get serializer =>
      _$providerDataExchangeImportRecordDtoMatchBasisEnumSerializer;

  const ProviderDataExchangeImportRecordDtoMatchBasisEnum._(String name)
    : super(name);

  static BuiltSet<ProviderDataExchangeImportRecordDtoMatchBasisEnum>
  get values => _$providerDataExchangeImportRecordDtoMatchBasisEnumValues;
  static ProviderDataExchangeImportRecordDtoMatchBasisEnum valueOf(
    String name,
  ) => _$providerDataExchangeImportRecordDtoMatchBasisEnumValueOf(name);
}
