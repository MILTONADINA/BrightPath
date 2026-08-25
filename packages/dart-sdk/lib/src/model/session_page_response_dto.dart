//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/session_page_info_dto.dart';
import 'package:brightpath_api/src/model/session_list_item_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'session_page_response_dto.g.dart';

/// SessionPageResponseDto
///
/// Properties:
/// * [items]
/// * [pageInfo]
@BuiltValue()
abstract class SessionPageResponseDto
    implements Built<SessionPageResponseDto, SessionPageResponseDtoBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<SessionListItemDto> get items;

  @BuiltValueField(wireName: r'pageInfo')
  SessionPageInfoDto get pageInfo;

  SessionPageResponseDto._();

  factory SessionPageResponseDto([
    void updates(SessionPageResponseDtoBuilder b),
  ]) = _$SessionPageResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SessionPageResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SessionPageResponseDto> get serializer =>
      _$SessionPageResponseDtoSerializer();
}

class _$SessionPageResponseDtoSerializer
    implements PrimitiveSerializer<SessionPageResponseDto> {
  @override
  final Iterable<Type> types = const [
    SessionPageResponseDto,
    _$SessionPageResponseDto,
  ];

  @override
  final String wireName = r'SessionPageResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SessionPageResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [FullType(SessionListItemDto)]),
    );
    yield r'pageInfo';
    yield serializers.serialize(
      object.pageInfo,
      specifiedType: const FullType(SessionPageInfoDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SessionPageResponseDto object, {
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
    required SessionPageResponseDtoBuilder result,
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
                      FullType(SessionListItemDto),
                    ]),
                  )
                  as BuiltList<SessionListItemDto>;
          result.items.replace(valueDes);
          break;
        case r'pageInfo':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(SessionPageInfoDto),
                  )
                  as SessionPageInfoDto;
          result.pageInfo.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SessionPageResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SessionPageResponseDtoBuilder();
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
