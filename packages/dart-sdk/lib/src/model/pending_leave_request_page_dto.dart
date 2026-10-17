//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/approvals_page_meta_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/pending_leave_request_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'pending_leave_request_page_dto.g.dart';

/// PendingLeaveRequestPageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class PendingLeaveRequestPageDto
    implements
        Built<PendingLeaveRequestPageDto, PendingLeaveRequestPageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<PendingLeaveRequestDto> get data;

  @BuiltValueField(wireName: r'meta')
  ApprovalsPageMetaDto get meta;

  PendingLeaveRequestPageDto._();

  factory PendingLeaveRequestPageDto([
    void updates(PendingLeaveRequestPageDtoBuilder b),
  ]) = _$PendingLeaveRequestPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PendingLeaveRequestPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PendingLeaveRequestPageDto> get serializer =>
      _$PendingLeaveRequestPageDtoSerializer();
}

class _$PendingLeaveRequestPageDtoSerializer
    implements PrimitiveSerializer<PendingLeaveRequestPageDto> {
  @override
  final Iterable<Type> types = const [
    PendingLeaveRequestPageDto,
    _$PendingLeaveRequestPageDto,
  ];

  @override
  final String wireName = r'PendingLeaveRequestPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PendingLeaveRequestPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(PendingLeaveRequestDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(ApprovalsPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PendingLeaveRequestPageDto object, {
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
    required PendingLeaveRequestPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [
              FullType(PendingLeaveRequestDto),
            ]),
          ) as BuiltList<PendingLeaveRequestDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(ApprovalsPageMetaDto),
          ) as ApprovalsPageMetaDto;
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
  PendingLeaveRequestPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PendingLeaveRequestPageDtoBuilder();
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
