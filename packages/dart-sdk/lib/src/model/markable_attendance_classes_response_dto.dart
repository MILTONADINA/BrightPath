//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/markable_attendance_class_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/markable_attendance_classes_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'markable_attendance_classes_response_dto.g.dart';

/// MarkableAttendanceClassesResponseDto
///
/// Properties:
/// * [pagination]
/// * [pagingMode]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class MarkableAttendanceClassesResponseDto
    implements
        Built<MarkableAttendanceClassesResponseDto,
            MarkableAttendanceClassesResponseDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  MarkableAttendanceClassesResponseDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'paging_mode')
  MarkableAttendanceClassesResponseDtoPagingModeEnum get pagingMode;
  // enum pagingModeEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<MarkableAttendanceClassDto> get data;

  @BuiltValueField(wireName: r'meta')
  MarkableAttendanceClassesMetaDto get meta;

  MarkableAttendanceClassesResponseDto._();

  factory MarkableAttendanceClassesResponseDto(
          [void updates(MarkableAttendanceClassesResponseDtoBuilder b)]) =
      _$MarkableAttendanceClassesResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(MarkableAttendanceClassesResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<MarkableAttendanceClassesResponseDto> get serializer =>
      _$MarkableAttendanceClassesResponseDtoSerializer();
}

class _$MarkableAttendanceClassesResponseDtoSerializer
    implements PrimitiveSerializer<MarkableAttendanceClassesResponseDto> {
  @override
  final Iterable<Type> types = const [
    MarkableAttendanceClassesResponseDto,
    _$MarkableAttendanceClassesResponseDto
  ];

  @override
  final String wireName = r'MarkableAttendanceClassesResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    MarkableAttendanceClassesResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType:
          const FullType(MarkableAttendanceClassesResponseDtoPaginationEnum),
    );
    yield r'paging_mode';
    yield serializers.serialize(
      object.pagingMode,
      specifiedType:
          const FullType(MarkableAttendanceClassesResponseDtoPagingModeEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(MarkableAttendanceClassDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(MarkableAttendanceClassesMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    MarkableAttendanceClassesResponseDto object, {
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
    required MarkableAttendanceClassesResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                MarkableAttendanceClassesResponseDtoPaginationEnum),
          ) as MarkableAttendanceClassesResponseDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'paging_mode':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                MarkableAttendanceClassesResponseDtoPagingModeEnum),
          ) as MarkableAttendanceClassesResponseDtoPagingModeEnum;
          result.pagingMode = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(MarkableAttendanceClassDto)]),
          ) as BuiltList<MarkableAttendanceClassDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(MarkableAttendanceClassesMetaDto),
          ) as MarkableAttendanceClassesMetaDto;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  MarkableAttendanceClassesResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = MarkableAttendanceClassesResponseDtoBuilder();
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

class MarkableAttendanceClassesResponseDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const MarkableAttendanceClassesResponseDtoPaginationEnum LIVE_KEYSET =
      _$markableAttendanceClassesResponseDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<MarkableAttendanceClassesResponseDtoPaginationEnum>
      get serializer =>
          _$markableAttendanceClassesResponseDtoPaginationEnumSerializer;

  const MarkableAttendanceClassesResponseDtoPaginationEnum._(String name)
      : super(name);

  static BuiltSet<MarkableAttendanceClassesResponseDtoPaginationEnum>
      get values => _$markableAttendanceClassesResponseDtoPaginationEnumValues;
  static MarkableAttendanceClassesResponseDtoPaginationEnum valueOf(
          String name) =>
      _$markableAttendanceClassesResponseDtoPaginationEnumValueOf(name);
}

class MarkableAttendanceClassesResponseDtoPagingModeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const MarkableAttendanceClassesResponseDtoPagingModeEnum LIVE_KEYSET =
      _$markableAttendanceClassesResponseDtoPagingModeEnum_LIVE_KEYSET;

  static Serializer<MarkableAttendanceClassesResponseDtoPagingModeEnum>
      get serializer =>
          _$markableAttendanceClassesResponseDtoPagingModeEnumSerializer;

  const MarkableAttendanceClassesResponseDtoPagingModeEnum._(String name)
      : super(name);

  static BuiltSet<MarkableAttendanceClassesResponseDtoPagingModeEnum>
      get values => _$markableAttendanceClassesResponseDtoPagingModeEnumValues;
  static MarkableAttendanceClassesResponseDtoPagingModeEnum valueOf(
          String name) =>
      _$markableAttendanceClassesResponseDtoPagingModeEnumValueOf(name);
}
