//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_dto_errors_contract_row_dto.g.dart';

/// ApiDtoErrorsContractRowDto
///
/// Properties:
/// * [operationId] - Controller.handler, stable across restarts
/// * [httpMethod]
/// * [path] - Route path without the global prefix
/// * [admissible] - D2 verdict: admissible to a release profile
/// * [violations]
/// * [projectsResponse] - Body is projected onto its response DTO
@BuiltValue()
abstract class ApiDtoErrorsContractRowDto
    implements
        Built<ApiDtoErrorsContractRowDto, ApiDtoErrorsContractRowDtoBuilder> {
  /// Controller.handler, stable across restarts
  @BuiltValueField(wireName: r'operation_id')
  String get operationId;

  @BuiltValueField(wireName: r'http_method')
  String get httpMethod;

  /// Route path without the global prefix
  @BuiltValueField(wireName: r'path')
  String get path;

  /// D2 verdict: admissible to a release profile
  @BuiltValueField(wireName: r'admissible')
  bool get admissible;

  @BuiltValueField(wireName: r'violations')
  BuiltList<ApiDtoErrorsContractRowDtoViolationsEnum> get violations;
  // enum violationsEnum {  REQUEST_DTO_MISSING,  RESPONSE_SCHEMA_MISSING,  AUTHORITY_DENYLIST_MISSING,  AUTHORITY_DENYLIST_STALE,  RESPONSE_NOT_PROJECTED,  };

  /// Body is projected onto its response DTO
  @BuiltValueField(wireName: r'projects_response')
  bool get projectsResponse;

  ApiDtoErrorsContractRowDto._();

  factory ApiDtoErrorsContractRowDto([
    void updates(ApiDtoErrorsContractRowDtoBuilder b),
  ]) = _$ApiDtoErrorsContractRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApiDtoErrorsContractRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiDtoErrorsContractRowDto> get serializer =>
      _$ApiDtoErrorsContractRowDtoSerializer();
}

class _$ApiDtoErrorsContractRowDtoSerializer
    implements PrimitiveSerializer<ApiDtoErrorsContractRowDto> {
  @override
  final Iterable<Type> types = const [
    ApiDtoErrorsContractRowDto,
    _$ApiDtoErrorsContractRowDto,
  ];

  @override
  final String wireName = r'ApiDtoErrorsContractRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiDtoErrorsContractRowDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'operation_id';
    yield serializers.serialize(
      object.operationId,
      specifiedType: const FullType(String),
    );
    yield r'http_method';
    yield serializers.serialize(
      object.httpMethod,
      specifiedType: const FullType(String),
    );
    yield r'path';
    yield serializers.serialize(
      object.path,
      specifiedType: const FullType(String),
    );
    yield r'admissible';
    yield serializers.serialize(
      object.admissible,
      specifiedType: const FullType(bool),
    );
    yield r'violations';
    yield serializers.serialize(
      object.violations,
      specifiedType: const FullType(BuiltList, [
        FullType(ApiDtoErrorsContractRowDtoViolationsEnum),
      ]),
    );
    yield r'projects_response';
    yield serializers.serialize(
      object.projectsResponse,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ApiDtoErrorsContractRowDto object, {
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
    required ApiDtoErrorsContractRowDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'operation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.operationId = valueDes;
          break;
        case r'http_method':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.httpMethod = valueDes;
          break;
        case r'path':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.path = valueDes;
          break;
        case r'admissible':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.admissible = valueDes;
          break;
        case r'violations':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ApiDtoErrorsContractRowDtoViolationsEnum),
                    ]),
                  )
                  as BuiltList<ApiDtoErrorsContractRowDtoViolationsEnum>;
          result.violations.replace(valueDes);
          break;
        case r'projects_response':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.projectsResponse = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApiDtoErrorsContractRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiDtoErrorsContractRowDtoBuilder();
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

class ApiDtoErrorsContractRowDtoViolationsEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'REQUEST_DTO_MISSING')
  static const ApiDtoErrorsContractRowDtoViolationsEnum REQUEST_DTO_MISSING =
      _$apiDtoErrorsContractRowDtoViolationsEnum_REQUEST_DTO_MISSING;
  @BuiltValueEnumConst(wireName: r'RESPONSE_SCHEMA_MISSING')
  static const ApiDtoErrorsContractRowDtoViolationsEnum
  RESPONSE_SCHEMA_MISSING =
      _$apiDtoErrorsContractRowDtoViolationsEnum_RESPONSE_SCHEMA_MISSING;
  @BuiltValueEnumConst(wireName: r'AUTHORITY_DENYLIST_MISSING')
  static const ApiDtoErrorsContractRowDtoViolationsEnum
  AUTHORITY_DENYLIST_MISSING =
      _$apiDtoErrorsContractRowDtoViolationsEnum_AUTHORITY_DENYLIST_MISSING;
  @BuiltValueEnumConst(wireName: r'AUTHORITY_DENYLIST_STALE')
  static const ApiDtoErrorsContractRowDtoViolationsEnum
  AUTHORITY_DENYLIST_STALE =
      _$apiDtoErrorsContractRowDtoViolationsEnum_AUTHORITY_DENYLIST_STALE;
  @BuiltValueEnumConst(wireName: r'RESPONSE_NOT_PROJECTED')
  static const ApiDtoErrorsContractRowDtoViolationsEnum RESPONSE_NOT_PROJECTED =
      _$apiDtoErrorsContractRowDtoViolationsEnum_RESPONSE_NOT_PROJECTED;

  static Serializer<ApiDtoErrorsContractRowDtoViolationsEnum> get serializer =>
      _$apiDtoErrorsContractRowDtoViolationsEnumSerializer;

  const ApiDtoErrorsContractRowDtoViolationsEnum._(String name) : super(name);

  static BuiltSet<ApiDtoErrorsContractRowDtoViolationsEnum> get values =>
      _$apiDtoErrorsContractRowDtoViolationsEnumValues;
  static ApiDtoErrorsContractRowDtoViolationsEnum valueOf(String name) =>
      _$apiDtoErrorsContractRowDtoViolationsEnumValueOf(name);
}
