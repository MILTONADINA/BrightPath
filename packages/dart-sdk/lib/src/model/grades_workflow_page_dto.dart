//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/grades_workflow_row_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/capped_list_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'grades_workflow_page_dto.g.dart';

/// GradesWorkflowPageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class GradesWorkflowPageDto
    implements Built<GradesWorkflowPageDto, GradesWorkflowPageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<GradesWorkflowRowDto> get data;

  @BuiltValueField(wireName: r'meta')
  CappedListMetaDto get meta;

  GradesWorkflowPageDto._();

  factory GradesWorkflowPageDto([
    void updates(GradesWorkflowPageDtoBuilder b),
  ]) = _$GradesWorkflowPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GradesWorkflowPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GradesWorkflowPageDto> get serializer =>
      _$GradesWorkflowPageDtoSerializer();
}

class _$GradesWorkflowPageDtoSerializer
    implements PrimitiveSerializer<GradesWorkflowPageDto> {
  @override
  final Iterable<Type> types = const [
    GradesWorkflowPageDto,
    _$GradesWorkflowPageDto,
  ];

  @override
  final String wireName = r'GradesWorkflowPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GradesWorkflowPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(GradesWorkflowRowDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(CappedListMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    GradesWorkflowPageDto object, {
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
    required GradesWorkflowPageDtoBuilder result,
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
                      FullType(GradesWorkflowRowDto),
                    ]),
                  )
                  as BuiltList<GradesWorkflowRowDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(CappedListMetaDto),
                  )
                  as CappedListMetaDto;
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
  GradesWorkflowPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GradesWorkflowPageDtoBuilder();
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
