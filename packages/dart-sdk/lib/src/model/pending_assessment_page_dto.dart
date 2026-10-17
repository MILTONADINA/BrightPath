//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/approvals_page_meta_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/pending_assessment_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'pending_assessment_page_dto.g.dart';

/// PendingAssessmentPageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class PendingAssessmentPageDto
    implements
        Built<PendingAssessmentPageDto, PendingAssessmentPageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<PendingAssessmentDto> get data;

  @BuiltValueField(wireName: r'meta')
  ApprovalsPageMetaDto get meta;

  PendingAssessmentPageDto._();

  factory PendingAssessmentPageDto([
    void updates(PendingAssessmentPageDtoBuilder b),
  ]) = _$PendingAssessmentPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PendingAssessmentPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PendingAssessmentPageDto> get serializer =>
      _$PendingAssessmentPageDtoSerializer();
}

class _$PendingAssessmentPageDtoSerializer
    implements PrimitiveSerializer<PendingAssessmentPageDto> {
  @override
  final Iterable<Type> types = const [
    PendingAssessmentPageDto,
    _$PendingAssessmentPageDto,
  ];

  @override
  final String wireName = r'PendingAssessmentPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PendingAssessmentPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(PendingAssessmentDto),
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
    PendingAssessmentPageDto object, {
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
    required PendingAssessmentPageDtoBuilder result,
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
              FullType(PendingAssessmentDto),
            ]),
          ) as BuiltList<PendingAssessmentDto>;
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
  PendingAssessmentPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PendingAssessmentPageDtoBuilder();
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
