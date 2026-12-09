//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/alumni_event_model_list_item_response_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_event_model_page_response_dto.g.dart';

/// AlumniEventModelPageResponseDto
///
/// Properties:
/// * [items]
/// * [nextCursor]
@BuiltValue()
abstract class AlumniEventModelPageResponseDto
    implements
        Built<
          AlumniEventModelPageResponseDto,
          AlumniEventModelPageResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'items')
  BuiltList<AlumniEventModelListItemResponseDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  AlumniEventModelPageResponseDto._();

  factory AlumniEventModelPageResponseDto([
    void updates(AlumniEventModelPageResponseDtoBuilder b),
  ]) = _$AlumniEventModelPageResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEventModelPageResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEventModelPageResponseDto> get serializer =>
      _$AlumniEventModelPageResponseDtoSerializer();
}

class _$AlumniEventModelPageResponseDtoSerializer
    implements PrimitiveSerializer<AlumniEventModelPageResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEventModelPageResponseDto,
    _$AlumniEventModelPageResponseDto,
  ];

  @override
  final String wireName = r'AlumniEventModelPageResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEventModelPageResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(AlumniEventModelListItemResponseDto),
      ]),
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
    AlumniEventModelPageResponseDto object, {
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
    required AlumniEventModelPageResponseDtoBuilder result,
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
                      FullType(AlumniEventModelListItemResponseDto),
                    ]),
                  )
                  as BuiltList<AlumniEventModelListItemResponseDto>;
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
  AlumniEventModelPageResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEventModelPageResponseDtoBuilder();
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
