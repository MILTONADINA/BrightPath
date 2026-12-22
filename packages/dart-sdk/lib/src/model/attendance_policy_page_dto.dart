//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/attendance_policy_view_dto.dart';
import 'package:brightpath_api/src/model/page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'attendance_policy_page_dto.g.dart';

/// AttendancePolicyPageDto
///
/// Properties:
/// * [pagingMode]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class AttendancePolicyPageDto
    implements Built<AttendancePolicyPageDto, AttendancePolicyPageDtoBuilder> {
  @BuiltValueField(wireName: r'paging_mode')
  AttendancePolicyPageDtoPagingModeEnum get pagingMode;
  // enum pagingModeEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<AttendancePolicyViewDto> get data;

  @BuiltValueField(wireName: r'meta')
  PageMetaDto get meta;

  AttendancePolicyPageDto._();

  factory AttendancePolicyPageDto(
          [void updates(AttendancePolicyPageDtoBuilder b)]) =
      _$AttendancePolicyPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AttendancePolicyPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AttendancePolicyPageDto> get serializer =>
      _$AttendancePolicyPageDtoSerializer();
}

class _$AttendancePolicyPageDtoSerializer
    implements PrimitiveSerializer<AttendancePolicyPageDto> {
  @override
  final Iterable<Type> types = const [
    AttendancePolicyPageDto,
    _$AttendancePolicyPageDto
  ];

  @override
  final String wireName = r'AttendancePolicyPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AttendancePolicyPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'paging_mode';
    yield serializers.serialize(
      object.pagingMode,
      specifiedType: const FullType(AttendancePolicyPageDtoPagingModeEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(AttendancePolicyViewDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(PageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AttendancePolicyPageDto object, {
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
    required AttendancePolicyPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'paging_mode':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(AttendancePolicyPageDtoPagingModeEnum),
          ) as AttendancePolicyPageDtoPagingModeEnum;
          result.pagingMode = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(AttendancePolicyViewDto)]),
          ) as BuiltList<AttendancePolicyViewDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(PageMetaDto),
          ) as PageMetaDto;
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
  AttendancePolicyPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AttendancePolicyPageDtoBuilder();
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

class AttendancePolicyPageDtoPagingModeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const AttendancePolicyPageDtoPagingModeEnum LIVE_KEYSET =
      _$attendancePolicyPageDtoPagingModeEnum_LIVE_KEYSET;

  static Serializer<AttendancePolicyPageDtoPagingModeEnum> get serializer =>
      _$attendancePolicyPageDtoPagingModeEnumSerializer;

  const AttendancePolicyPageDtoPagingModeEnum._(String name) : super(name);

  static BuiltSet<AttendancePolicyPageDtoPagingModeEnum> get values =>
      _$attendancePolicyPageDtoPagingModeEnumValues;
  static AttendancePolicyPageDtoPagingModeEnum valueOf(String name) =>
      _$attendancePolicyPageDtoPagingModeEnumValueOf(name);
}
