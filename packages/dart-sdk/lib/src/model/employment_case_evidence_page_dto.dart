//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/employment_case_evidence_item_dto.dart';
import 'package:brightpath_api/src/model/employment_case_workspace_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_case_evidence_page_dto.g.dart';

/// EmploymentCaseEvidencePageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class EmploymentCaseEvidencePageDto
    implements
        Built<
          EmploymentCaseEvidencePageDto,
          EmploymentCaseEvidencePageDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<EmploymentCaseEvidenceItemDto> get data;

  @BuiltValueField(wireName: r'meta')
  EmploymentCaseWorkspacePageMetaDto get meta;

  EmploymentCaseEvidencePageDto._();

  factory EmploymentCaseEvidencePageDto([
    void updates(EmploymentCaseEvidencePageDtoBuilder b),
  ]) = _$EmploymentCaseEvidencePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentCaseEvidencePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentCaseEvidencePageDto> get serializer =>
      _$EmploymentCaseEvidencePageDtoSerializer();
}

class _$EmploymentCaseEvidencePageDtoSerializer
    implements PrimitiveSerializer<EmploymentCaseEvidencePageDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentCaseEvidencePageDto,
    _$EmploymentCaseEvidencePageDto,
  ];

  @override
  final String wireName = r'EmploymentCaseEvidencePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentCaseEvidencePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(EmploymentCaseEvidenceItemDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(EmploymentCaseWorkspacePageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentCaseEvidencePageDto object, {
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
    required EmploymentCaseEvidencePageDtoBuilder result,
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
                      FullType(EmploymentCaseEvidenceItemDto),
                    ]),
                  )
                  as BuiltList<EmploymentCaseEvidenceItemDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      EmploymentCaseWorkspacePageMetaDto,
                    ),
                  )
                  as EmploymentCaseWorkspacePageMetaDto;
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
  EmploymentCaseEvidencePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentCaseEvidencePageDtoBuilder();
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
