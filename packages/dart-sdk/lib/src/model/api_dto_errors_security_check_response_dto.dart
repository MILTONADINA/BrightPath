//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/api_dto_errors_security_check_item_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_dto_errors_security_check_response_dto.g.dart';

/// ApiDtoErrorsSecurityCheckResponseDto
///
/// Properties:
/// * [passed]
/// * [total]
/// * [checks]
@BuiltValue()
abstract class ApiDtoErrorsSecurityCheckResponseDto
    implements
        Built<
          ApiDtoErrorsSecurityCheckResponseDto,
          ApiDtoErrorsSecurityCheckResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'passed')
  int get passed;

  @BuiltValueField(wireName: r'total')
  int get total;

  @BuiltValueField(wireName: r'checks')
  BuiltList<ApiDtoErrorsSecurityCheckItemDto> get checks;

  ApiDtoErrorsSecurityCheckResponseDto._();

  factory ApiDtoErrorsSecurityCheckResponseDto([
    void updates(ApiDtoErrorsSecurityCheckResponseDtoBuilder b),
  ]) = _$ApiDtoErrorsSecurityCheckResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApiDtoErrorsSecurityCheckResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiDtoErrorsSecurityCheckResponseDto> get serializer =>
      _$ApiDtoErrorsSecurityCheckResponseDtoSerializer();
}

class _$ApiDtoErrorsSecurityCheckResponseDtoSerializer
    implements PrimitiveSerializer<ApiDtoErrorsSecurityCheckResponseDto> {
  @override
  final Iterable<Type> types = const [
    ApiDtoErrorsSecurityCheckResponseDto,
    _$ApiDtoErrorsSecurityCheckResponseDto,
  ];

  @override
  final String wireName = r'ApiDtoErrorsSecurityCheckResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiDtoErrorsSecurityCheckResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'passed';
    yield serializers.serialize(
      object.passed,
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
        FullType(ApiDtoErrorsSecurityCheckItemDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ApiDtoErrorsSecurityCheckResponseDto object, {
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
    required ApiDtoErrorsSecurityCheckResponseDtoBuilder result,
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
                      FullType(ApiDtoErrorsSecurityCheckItemDto),
                    ]),
                  )
                  as BuiltList<ApiDtoErrorsSecurityCheckItemDto>;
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
  ApiDtoErrorsSecurityCheckResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiDtoErrorsSecurityCheckResponseDtoBuilder();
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
