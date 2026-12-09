//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/identity_context_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'identity_context_list_dto.g.dart';

/// IdentityContextListDto
///
/// Properties:
/// * [items]
/// * [complete] - False when more contexts exist than this page returned (at most 100 per page): pass next_cursor to read the rest
/// * [nextCursor] - Pass as `cursor` for the next page; null on the last page
@BuiltValue()
abstract class IdentityContextListDto
    implements Built<IdentityContextListDto, IdentityContextListDtoBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<IdentityContextDto> get items;

  /// False when more contexts exist than this page returned (at most 100 per page): pass next_cursor to read the rest
  @BuiltValueField(wireName: r'complete')
  bool get complete;

  /// Pass as `cursor` for the next page; null on the last page
  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  IdentityContextListDto._();

  factory IdentityContextListDto([
    void updates(IdentityContextListDtoBuilder b),
  ]) = _$IdentityContextListDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IdentityContextListDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IdentityContextListDto> get serializer =>
      _$IdentityContextListDtoSerializer();
}

class _$IdentityContextListDtoSerializer
    implements PrimitiveSerializer<IdentityContextListDto> {
  @override
  final Iterable<Type> types = const [
    IdentityContextListDto,
    _$IdentityContextListDto,
  ];

  @override
  final String wireName = r'IdentityContextListDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IdentityContextListDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [FullType(IdentityContextDto)]),
    );
    yield r'complete';
    yield serializers.serialize(
      object.complete,
      specifiedType: const FullType(bool),
    );
    yield r'next_cursor';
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
    IdentityContextListDto object, {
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
    required IdentityContextListDtoBuilder result,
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
                      FullType(IdentityContextDto),
                    ]),
                  )
                  as BuiltList<IdentityContextDto>;
          result.items.replace(valueDes);
          break;
        case r'complete':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.complete = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IdentityContextListDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IdentityContextListDtoBuilder();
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
