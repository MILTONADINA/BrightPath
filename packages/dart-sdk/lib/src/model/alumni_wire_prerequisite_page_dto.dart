//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/alumni_wire_prerequisite_view_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_wire_prerequisite_page_dto.g.dart';

/// AlumniWirePrerequisitePageDto
///
/// Properties:
/// * [data]
/// * [nextCursor]
/// * [pagination]
@BuiltValue()
abstract class AlumniWirePrerequisitePageDto
    implements
        Built<AlumniWirePrerequisitePageDto,
            AlumniWirePrerequisitePageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<AlumniWirePrerequisiteViewDto> get data;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  AlumniWirePrerequisitePageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  AlumniWirePrerequisitePageDto._();

  factory AlumniWirePrerequisitePageDto(
          [void updates(AlumniWirePrerequisitePageDtoBuilder b)]) =
      _$AlumniWirePrerequisitePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniWirePrerequisitePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniWirePrerequisitePageDto> get serializer =>
      _$AlumniWirePrerequisitePageDtoSerializer();
}

class _$AlumniWirePrerequisitePageDtoSerializer
    implements PrimitiveSerializer<AlumniWirePrerequisitePageDto> {
  @override
  final Iterable<Type> types = const [
    AlumniWirePrerequisitePageDto,
    _$AlumniWirePrerequisitePageDto
  ];

  @override
  final String wireName = r'AlumniWirePrerequisitePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniWirePrerequisitePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(AlumniWirePrerequisiteViewDto)]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType:
          const FullType(AlumniWirePrerequisitePageDtoPaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniWirePrerequisitePageDto object, {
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
    required AlumniWirePrerequisitePageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(AlumniWirePrerequisiteViewDto)]),
          ) as BuiltList<AlumniWirePrerequisiteViewDto>;
          result.data.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(AlumniWirePrerequisitePageDtoPaginationEnum),
          ) as AlumniWirePrerequisitePageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniWirePrerequisitePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniWirePrerequisitePageDtoBuilder();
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

class AlumniWirePrerequisitePageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const AlumniWirePrerequisitePageDtoPaginationEnum LIVE_KEYSET =
      _$alumniWirePrerequisitePageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<AlumniWirePrerequisitePageDtoPaginationEnum>
      get serializer => _$alumniWirePrerequisitePageDtoPaginationEnumSerializer;

  const AlumniWirePrerequisitePageDtoPaginationEnum._(String name)
      : super(name);

  static BuiltSet<AlumniWirePrerequisitePageDtoPaginationEnum> get values =>
      _$alumniWirePrerequisitePageDtoPaginationEnumValues;
  static AlumniWirePrerequisitePageDtoPaginationEnum valueOf(String name) =>
      _$alumniWirePrerequisitePageDtoPaginationEnumValueOf(name);
}
