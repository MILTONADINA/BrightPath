//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/api_dto_errors_contract_row_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_dto_errors_contract_report_dto.g.dart';

/// ApiDtoErrorsContractReportDto
///
/// Properties:
/// * [items]
/// * [nextCursor]
/// * [totalOperations] - Operations inspected (whole set, counted)
/// * [inadmissibleOperations] - Operations with at least one violation
/// * [denylistVersion] - Authority-field denylist version in force
@BuiltValue()
abstract class ApiDtoErrorsContractReportDto
    implements
        Built<
          ApiDtoErrorsContractReportDto,
          ApiDtoErrorsContractReportDtoBuilder
        > {
  @BuiltValueField(wireName: r'items')
  BuiltList<ApiDtoErrorsContractRowDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  /// Operations inspected (whole set, counted)
  @BuiltValueField(wireName: r'total_operations')
  num get totalOperations;

  /// Operations with at least one violation
  @BuiltValueField(wireName: r'inadmissible_operations')
  num get inadmissibleOperations;

  /// Authority-field denylist version in force
  @BuiltValueField(wireName: r'denylist_version')
  num get denylistVersion;

  ApiDtoErrorsContractReportDto._();

  factory ApiDtoErrorsContractReportDto([
    void updates(ApiDtoErrorsContractReportDtoBuilder b),
  ]) = _$ApiDtoErrorsContractReportDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApiDtoErrorsContractReportDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiDtoErrorsContractReportDto> get serializer =>
      _$ApiDtoErrorsContractReportDtoSerializer();
}

class _$ApiDtoErrorsContractReportDtoSerializer
    implements PrimitiveSerializer<ApiDtoErrorsContractReportDto> {
  @override
  final Iterable<Type> types = const [
    ApiDtoErrorsContractReportDto,
    _$ApiDtoErrorsContractReportDto,
  ];

  @override
  final String wireName = r'ApiDtoErrorsContractReportDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiDtoErrorsContractReportDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(ApiDtoErrorsContractRowDto),
      ]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'total_operations';
    yield serializers.serialize(
      object.totalOperations,
      specifiedType: const FullType(num),
    );
    yield r'inadmissible_operations';
    yield serializers.serialize(
      object.inadmissibleOperations,
      specifiedType: const FullType(num),
    );
    yield r'denylist_version';
    yield serializers.serialize(
      object.denylistVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ApiDtoErrorsContractReportDto object, {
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
    required ApiDtoErrorsContractReportDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ApiDtoErrorsContractRowDto),
                    ]),
                  )
                  as BuiltList<ApiDtoErrorsContractRowDto>;
          result.items.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'total_operations':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.totalOperations = valueDes;
          break;
        case r'inadmissible_operations':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.inadmissibleOperations = valueDes;
          break;
        case r'denylist_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.denylistVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApiDtoErrorsContractReportDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiDtoErrorsContractReportDtoBuilder();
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
