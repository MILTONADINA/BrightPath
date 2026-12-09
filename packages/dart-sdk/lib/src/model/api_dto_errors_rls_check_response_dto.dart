//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/api_dto_errors_rls_table_check_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_dto_errors_rls_check_response_dto.g.dart';

/// ApiDtoErrorsRlsCheckResponseDto
///
/// Properties:
/// * [passed]
/// * [failed]
/// * [total]
/// * [checks]
@BuiltValue()
abstract class ApiDtoErrorsRlsCheckResponseDto
    implements
        Built<
          ApiDtoErrorsRlsCheckResponseDto,
          ApiDtoErrorsRlsCheckResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'passed')
  int get passed;

  @BuiltValueField(wireName: r'failed')
  int get failed;

  @BuiltValueField(wireName: r'total')
  int get total;

  @BuiltValueField(wireName: r'checks')
  BuiltList<ApiDtoErrorsRlsTableCheckDto> get checks;

  ApiDtoErrorsRlsCheckResponseDto._();

  factory ApiDtoErrorsRlsCheckResponseDto([
    void updates(ApiDtoErrorsRlsCheckResponseDtoBuilder b),
  ]) = _$ApiDtoErrorsRlsCheckResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApiDtoErrorsRlsCheckResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiDtoErrorsRlsCheckResponseDto> get serializer =>
      _$ApiDtoErrorsRlsCheckResponseDtoSerializer();
}

class _$ApiDtoErrorsRlsCheckResponseDtoSerializer
    implements PrimitiveSerializer<ApiDtoErrorsRlsCheckResponseDto> {
  @override
  final Iterable<Type> types = const [
    ApiDtoErrorsRlsCheckResponseDto,
    _$ApiDtoErrorsRlsCheckResponseDto,
  ];

  @override
  final String wireName = r'ApiDtoErrorsRlsCheckResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiDtoErrorsRlsCheckResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'passed';
    yield serializers.serialize(
      object.passed,
      specifiedType: const FullType(int),
    );
    yield r'failed';
    yield serializers.serialize(
      object.failed,
      specifiedType: const FullType(int),
    );
    yield r'total';
    yield serializers.serialize(
      object.total,
      specifiedType: const FullType(int),
    );
    yield r'checks';
    yield serializers.serialize(
      object.checks,
      specifiedType: const FullType(BuiltList, [
        FullType(ApiDtoErrorsRlsTableCheckDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ApiDtoErrorsRlsCheckResponseDto object, {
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
    required ApiDtoErrorsRlsCheckResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'passed':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.passed = valueDes;
          break;
        case r'failed':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.failed = valueDes;
          break;
        case r'total':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.total = valueDes;
          break;
        case r'checks':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ApiDtoErrorsRlsTableCheckDto),
                    ]),
                  )
                  as BuiltList<ApiDtoErrorsRlsTableCheckDto>;
          result.checks.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApiDtoErrorsRlsCheckResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiDtoErrorsRlsCheckResponseDtoBuilder();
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
