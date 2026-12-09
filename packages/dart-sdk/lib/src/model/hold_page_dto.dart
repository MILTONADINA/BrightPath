//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/hold_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'hold_page_dto.g.dart';

/// HoldPageDto
///
/// Properties:
/// * [items]
/// * [nextCursor]
@BuiltValue()
abstract class HoldPageDto implements Built<HoldPageDto, HoldPageDtoBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<HoldDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  HoldPageDto._();

  factory HoldPageDto([void updates(HoldPageDtoBuilder b)]) = _$HoldPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(HoldPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<HoldPageDto> get serializer => _$HoldPageDtoSerializer();
}

class _$HoldPageDtoSerializer implements PrimitiveSerializer<HoldPageDto> {
  @override
  final Iterable<Type> types = const [HoldPageDto, _$HoldPageDto];

  @override
  final String wireName = r'HoldPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    HoldPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [FullType(HoldDto)]),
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
    HoldPageDto object, {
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
    required HoldPageDtoBuilder result,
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
                      FullType(HoldDto),
                    ]),
                  )
                  as BuiltList<HoldDto>;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  HoldPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = HoldPageDtoBuilder();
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
