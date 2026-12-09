//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/lms_assignment_page_meta_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/lms_assignment_lateness_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_assignment_lateness_page_dto.g.dart';

/// LmsAssignmentLatenessPageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class LmsAssignmentLatenessPageDto
    implements
        Built<
          LmsAssignmentLatenessPageDto,
          LmsAssignmentLatenessPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<LmsAssignmentLatenessViewDto> get data;

  @BuiltValueField(wireName: r'meta')
  LmsAssignmentPageMetaDto get meta;

  LmsAssignmentLatenessPageDto._();

  factory LmsAssignmentLatenessPageDto([
    void updates(LmsAssignmentLatenessPageDtoBuilder b),
  ]) = _$LmsAssignmentLatenessPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAssignmentLatenessPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAssignmentLatenessPageDto> get serializer =>
      _$LmsAssignmentLatenessPageDtoSerializer();
}

class _$LmsAssignmentLatenessPageDtoSerializer
    implements PrimitiveSerializer<LmsAssignmentLatenessPageDto> {
  @override
  final Iterable<Type> types = const [
    LmsAssignmentLatenessPageDto,
    _$LmsAssignmentLatenessPageDto,
  ];

  @override
  final String wireName = r'LmsAssignmentLatenessPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAssignmentLatenessPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(LmsAssignmentLatenessViewDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(LmsAssignmentPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAssignmentLatenessPageDto object, {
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
    required LmsAssignmentLatenessPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(LmsAssignmentLatenessViewDto),
                    ]),
                  )
                  as BuiltList<LmsAssignmentLatenessViewDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(LmsAssignmentPageMetaDto),
                  )
                  as LmsAssignmentPageMetaDto;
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
  LmsAssignmentLatenessPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAssignmentLatenessPageDtoBuilder();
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
