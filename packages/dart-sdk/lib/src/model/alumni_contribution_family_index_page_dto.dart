//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/alumni_contribution_family_index_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_contribution_family_index_page_dto.g.dart';

/// AlumniContributionFamilyIndexPageDto
///
/// Properties:
/// * [items]
/// * [nextCursor]
@BuiltValue()
abstract class AlumniContributionFamilyIndexPageDto
    implements
        Built<
          AlumniContributionFamilyIndexPageDto,
          AlumniContributionFamilyIndexPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'items')
  BuiltList<AlumniContributionFamilyIndexItemDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  AlumniContributionFamilyIndexPageDto._();

  factory AlumniContributionFamilyIndexPageDto([
    void updates(AlumniContributionFamilyIndexPageDtoBuilder b),
  ]) = _$AlumniContributionFamilyIndexPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniContributionFamilyIndexPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniContributionFamilyIndexPageDto> get serializer =>
      _$AlumniContributionFamilyIndexPageDtoSerializer();
}

class _$AlumniContributionFamilyIndexPageDtoSerializer
    implements PrimitiveSerializer<AlumniContributionFamilyIndexPageDto> {
  @override
  final Iterable<Type> types = const [
    AlumniContributionFamilyIndexPageDto,
    _$AlumniContributionFamilyIndexPageDto,
  ];

  @override
  final String wireName = r'AlumniContributionFamilyIndexPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniContributionFamilyIndexPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(AlumniContributionFamilyIndexItemDto),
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
    AlumniContributionFamilyIndexPageDto object, {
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
    required AlumniContributionFamilyIndexPageDtoBuilder result,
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
                      FullType(AlumniContributionFamilyIndexItemDto),
                    ]),
                  )
                  as BuiltList<AlumniContributionFamilyIndexItemDto>;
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
  AlumniContributionFamilyIndexPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniContributionFamilyIndexPageDtoBuilder();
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
