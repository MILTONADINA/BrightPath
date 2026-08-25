//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'session_page_info_dto.g.dart';

/// SessionPageInfoDto
///
/// Properties:
/// * [hasMore]
/// * [nextCursor]
@BuiltValue()
abstract class SessionPageInfoDto
    implements Built<SessionPageInfoDto, SessionPageInfoDtoBuilder> {
  @BuiltValueField(wireName: r'hasMore')
  bool get hasMore;

  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  SessionPageInfoDto._();

  factory SessionPageInfoDto([void updates(SessionPageInfoDtoBuilder b)]) =
      _$SessionPageInfoDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SessionPageInfoDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SessionPageInfoDto> get serializer =>
      _$SessionPageInfoDtoSerializer();
}

class _$SessionPageInfoDtoSerializer
    implements PrimitiveSerializer<SessionPageInfoDto> {
  @override
  final Iterable<Type> types = const [SessionPageInfoDto, _$SessionPageInfoDto];

  @override
  final String wireName = r'SessionPageInfoDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SessionPageInfoDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
    SessionPageInfoDto object, {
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
    required SessionPageInfoDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
  SessionPageInfoDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SessionPageInfoDtoBuilder();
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
