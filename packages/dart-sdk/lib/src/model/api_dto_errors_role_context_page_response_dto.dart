//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/api_dto_errors_role_context_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_dto_errors_role_context_page_response_dto.g.dart';

/// ApiDtoErrorsRoleContextPageResponseDto
///
/// Properties:
/// * [items]
/// * [hasMore]
/// * [nextCursor]
@BuiltValue()
abstract class ApiDtoErrorsRoleContextPageResponseDto
    implements
        Built<
          ApiDtoErrorsRoleContextPageResponseDto,
          ApiDtoErrorsRoleContextPageResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'items')
  BuiltList<ApiDtoErrorsRoleContextResponseDto> get items;

  @BuiltValueField(wireName: r'hasMore')
  bool get hasMore;

  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  ApiDtoErrorsRoleContextPageResponseDto._();

  factory ApiDtoErrorsRoleContextPageResponseDto([
    void updates(ApiDtoErrorsRoleContextPageResponseDtoBuilder b),
  ]) = _$ApiDtoErrorsRoleContextPageResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApiDtoErrorsRoleContextPageResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiDtoErrorsRoleContextPageResponseDto> get serializer =>
      _$ApiDtoErrorsRoleContextPageResponseDtoSerializer();
}

class _$ApiDtoErrorsRoleContextPageResponseDtoSerializer
    implements PrimitiveSerializer<ApiDtoErrorsRoleContextPageResponseDto> {
  @override
  final Iterable<Type> types = const [
    ApiDtoErrorsRoleContextPageResponseDto,
    _$ApiDtoErrorsRoleContextPageResponseDto,
  ];

  @override
  final String wireName = r'ApiDtoErrorsRoleContextPageResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiDtoErrorsRoleContextPageResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(ApiDtoErrorsRoleContextResponseDto),
      ]),
    );
    yield r'hasMore';
    yield serializers.serialize(
      object.hasMore,
      specifiedType: const FullType(bool),
    );
    yield r'nextCursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    ApiDtoErrorsRoleContextPageResponseDto object, {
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
    required ApiDtoErrorsRoleContextPageResponseDtoBuilder result,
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
                      FullType(ApiDtoErrorsRoleContextResponseDto),
                    ]),
                  )
                  as BuiltList<ApiDtoErrorsRoleContextResponseDto>;
          result.items.replace(valueDes);
          break;
        case r'hasMore':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.hasMore = valueDes;
          break;
        case r'nextCursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApiDtoErrorsRoleContextPageResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiDtoErrorsRoleContextPageResponseDtoBuilder();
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
