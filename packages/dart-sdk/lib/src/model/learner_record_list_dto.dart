//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/student_record_page_meta_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/learner_record_list_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_record_list_dto.g.dart';

/// LearnerRecordListDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class LearnerRecordListDto
    implements Built<LearnerRecordListDto, LearnerRecordListDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<LearnerRecordListItemDto> get data;

  @BuiltValueField(wireName: r'meta')
  StudentRecordPageMetaDto get meta;

  LearnerRecordListDto._();

  factory LearnerRecordListDto([void updates(LearnerRecordListDtoBuilder b)]) =
      _$LearnerRecordListDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerRecordListDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerRecordListDto> get serializer =>
      _$LearnerRecordListDtoSerializer();
}

class _$LearnerRecordListDtoSerializer
    implements PrimitiveSerializer<LearnerRecordListDto> {
  @override
  final Iterable<Type> types = const [
    LearnerRecordListDto,
    _$LearnerRecordListDto
  ];

  @override
  final String wireName = r'LearnerRecordListDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerRecordListDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(LearnerRecordListItemDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(StudentRecordPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LearnerRecordListDto object, {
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
    required LearnerRecordListDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(LearnerRecordListItemDto)]),
          ) as BuiltList<LearnerRecordListItemDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(StudentRecordPageMetaDto),
          ) as StudentRecordPageMetaDto;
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
  LearnerRecordListDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerRecordListDtoBuilder();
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
