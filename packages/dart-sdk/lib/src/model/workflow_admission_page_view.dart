//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/workflow_admission_view_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'workflow_admission_page_view.g.dart';

/// WorkflowAdmissionPageView
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class WorkflowAdmissionPageView
    implements
        Built<WorkflowAdmissionPageView, WorkflowAdmissionPageViewBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<WorkflowAdmissionViewDto> get data;

  @BuiltValueField(wireName: r'meta')
  PageMetaDto get meta;

  WorkflowAdmissionPageView._();

  factory WorkflowAdmissionPageView([
    void updates(WorkflowAdmissionPageViewBuilder b),
  ]) = _$WorkflowAdmissionPageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkflowAdmissionPageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkflowAdmissionPageView> get serializer =>
      _$WorkflowAdmissionPageViewSerializer();
}

class _$WorkflowAdmissionPageViewSerializer
    implements PrimitiveSerializer<WorkflowAdmissionPageView> {
  @override
  final Iterable<Type> types = const [
    WorkflowAdmissionPageView,
    _$WorkflowAdmissionPageView,
  ];

  @override
  final String wireName = r'WorkflowAdmissionPageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkflowAdmissionPageView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(WorkflowAdmissionViewDto),
      ]),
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
    WorkflowAdmissionPageView object, {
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
    required WorkflowAdmissionPageViewBuilder result,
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
                      FullType(WorkflowAdmissionViewDto),
                    ]),
                  )
                  as BuiltList<WorkflowAdmissionViewDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(PageMetaDto),
                  )
                  as PageMetaDto;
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
  WorkflowAdmissionPageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkflowAdmissionPageViewBuilder();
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
