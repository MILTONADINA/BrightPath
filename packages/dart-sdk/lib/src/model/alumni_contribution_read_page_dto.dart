//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/alumni_contribution_read_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_contribution_read_page_dto.g.dart';

/// AlumniContributionReadPageDto
///
/// Properties:
/// * [items]
/// * [nextCursor] - Pass as `after` for the next page; null on the last page
@BuiltValue()
abstract class AlumniContributionReadPageDto
    implements
        Built<
          AlumniContributionReadPageDto,
          AlumniContributionReadPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'items')
  BuiltList<AlumniContributionReadItemDto> get items;

  /// Pass as `after` for the next page; null on the last page
  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  AlumniContributionReadPageDto._();

  factory AlumniContributionReadPageDto([
    void updates(AlumniContributionReadPageDtoBuilder b),
  ]) = _$AlumniContributionReadPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniContributionReadPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniContributionReadPageDto> get serializer =>
      _$AlumniContributionReadPageDtoSerializer();
}

class _$AlumniContributionReadPageDtoSerializer
    implements PrimitiveSerializer<AlumniContributionReadPageDto> {
  @override
  final Iterable<Type> types = const [
    AlumniContributionReadPageDto,
    _$AlumniContributionReadPageDto,
  ];

  @override
  final String wireName = r'AlumniContributionReadPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniContributionReadPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(AlumniContributionReadItemDto),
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
    AlumniContributionReadPageDto object, {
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
    required AlumniContributionReadPageDtoBuilder result,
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
                      FullType(AlumniContributionReadItemDto),
                    ]),
                  )
                  as BuiltList<AlumniContributionReadItemDto>;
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
  AlumniContributionReadPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniContributionReadPageDtoBuilder();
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
