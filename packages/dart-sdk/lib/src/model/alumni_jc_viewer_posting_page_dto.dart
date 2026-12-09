//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/alumni_jc_viewer_posting_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_jc_viewer_posting_page_dto.g.dart';

/// AlumniJcViewerPostingPageDto
///
/// Properties:
/// * [items]
/// * [nextCursor]
@BuiltValue()
abstract class AlumniJcViewerPostingPageDto
    implements
        Built<
          AlumniJcViewerPostingPageDto,
          AlumniJcViewerPostingPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'items')
  BuiltList<AlumniJcViewerPostingDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  AlumniJcViewerPostingPageDto._();

  factory AlumniJcViewerPostingPageDto([
    void updates(AlumniJcViewerPostingPageDtoBuilder b),
  ]) = _$AlumniJcViewerPostingPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniJcViewerPostingPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniJcViewerPostingPageDto> get serializer =>
      _$AlumniJcViewerPostingPageDtoSerializer();
}

class _$AlumniJcViewerPostingPageDtoSerializer
    implements PrimitiveSerializer<AlumniJcViewerPostingPageDto> {
  @override
  final Iterable<Type> types = const [
    AlumniJcViewerPostingPageDto,
    _$AlumniJcViewerPostingPageDto,
  ];

  @override
  final String wireName = r'AlumniJcViewerPostingPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniJcViewerPostingPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(AlumniJcViewerPostingDto),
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
    AlumniJcViewerPostingPageDto object, {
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
    required AlumniJcViewerPostingPageDtoBuilder result,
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
                      FullType(AlumniJcViewerPostingDto),
                    ]),
                  )
                  as BuiltList<AlumniJcViewerPostingDto>;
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
  AlumniJcViewerPostingPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniJcViewerPostingPageDtoBuilder();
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
