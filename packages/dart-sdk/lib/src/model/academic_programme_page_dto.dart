//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/academic_programme_item_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_programme_page_dto.g.dart';

/// AcademicProgrammePageDto
///
/// Properties:
/// * [items]
/// * [nextCursor]
@BuiltValue()
abstract class AcademicProgrammePageDto
    implements
        Built<AcademicProgrammePageDto, AcademicProgrammePageDtoBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<AcademicProgrammeItemDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  AcademicProgrammePageDto._();

  factory AcademicProgrammePageDto(
          [void updates(AcademicProgrammePageDtoBuilder b)]) =
      _$AcademicProgrammePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicProgrammePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicProgrammePageDto> get serializer =>
      _$AcademicProgrammePageDtoSerializer();
}

class _$AcademicProgrammePageDtoSerializer
    implements PrimitiveSerializer<AcademicProgrammePageDto> {
  @override
  final Iterable<Type> types = const [
    AcademicProgrammePageDto,
    _$AcademicProgrammePageDto
  ];

  @override
  final String wireName = r'AcademicProgrammePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicProgrammePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(AcademicProgrammeItemDto)]),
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
    AcademicProgrammePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required AcademicProgrammePageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(AcademicProgrammeItemDto)]),
          ) as BuiltList<AcademicProgrammeItemDto>;
          result.items.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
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
  AcademicProgrammePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicProgrammePageDtoBuilder();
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
