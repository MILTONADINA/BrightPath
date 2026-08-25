//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/api_key_enforcement_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/api_key_view_dto.dart';
import 'package:brightpath_api/src/model/api_key_page_info_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_key_page_response_dto.g.dart';

/// ApiKeyPageResponseDto
///
/// Properties:
/// * [items]
/// * [total]
/// * [pageInfo]
/// * [enforcement]
@BuiltValue()
abstract class ApiKeyPageResponseDto
    implements Built<ApiKeyPageResponseDto, ApiKeyPageResponseDtoBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<ApiKeyViewDto> get items;

  @BuiltValueField(wireName: r'total')
  num get total;

  @BuiltValueField(wireName: r'pageInfo')
  ApiKeyPageInfoDto get pageInfo;

  @BuiltValueField(wireName: r'enforcement')
  ApiKeyEnforcementDto get enforcement;

  ApiKeyPageResponseDto._();

  factory ApiKeyPageResponseDto([
    void updates(ApiKeyPageResponseDtoBuilder b),
  ]) = _$ApiKeyPageResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApiKeyPageResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiKeyPageResponseDto> get serializer =>
      _$ApiKeyPageResponseDtoSerializer();
}

class _$ApiKeyPageResponseDtoSerializer
    implements PrimitiveSerializer<ApiKeyPageResponseDto> {
  @override
  final Iterable<Type> types = const [
    ApiKeyPageResponseDto,
    _$ApiKeyPageResponseDto,
  ];

  @override
  final String wireName = r'ApiKeyPageResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiKeyPageResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [FullType(ApiKeyViewDto)]),
    );
    yield r'total';
    yield serializers.serialize(
      object.total,
      specifiedType: const FullType(num),
    );
    yield r'pageInfo';
    yield serializers.serialize(
      object.pageInfo,
      specifiedType: const FullType(ApiKeyPageInfoDto),
    );
    yield r'enforcement';
    yield serializers.serialize(
      object.enforcement,
      specifiedType: const FullType(ApiKeyEnforcementDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ApiKeyPageResponseDto object, {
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
    required ApiKeyPageResponseDtoBuilder result,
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
                      FullType(ApiKeyViewDto),
                    ]),
                  )
                  as BuiltList<ApiKeyViewDto>;
          result.items.replace(valueDes);
          break;
        case r'total':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.total = valueDes;
          break;
        case r'pageInfo':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(ApiKeyPageInfoDto),
                  )
                  as ApiKeyPageInfoDto;
          result.pageInfo.replace(valueDes);
          break;
        case r'enforcement':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(ApiKeyEnforcementDto),
                  )
                  as ApiKeyEnforcementDto;
          result.enforcement.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApiKeyPageResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiKeyPageResponseDtoBuilder();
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
