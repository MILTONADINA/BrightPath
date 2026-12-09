//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'recruitment_requisition_checklist_dto.g.dart';

/// RecruitmentRequisitionChecklistDto
///
/// Properties:
/// * [requisitionId]
/// * [revision]
/// * [status]
/// * [missing]
/// * [complete]
@BuiltValue()
abstract class RecruitmentRequisitionChecklistDto
    implements
        Built<
          RecruitmentRequisitionChecklistDto,
          RecruitmentRequisitionChecklistDtoBuilder
        > {
  @BuiltValueField(wireName: r'requisition_id')
  String get requisitionId;

  @BuiltValueField(wireName: r'revision')
  num get revision;

  @BuiltValueField(wireName: r'status')
  RecruitmentRequisitionChecklistDtoStatusEnum get status;
  // enum statusEnum {  draft,  published,  superseded,  closed,  };

  @BuiltValueField(wireName: r'missing')
  BuiltList<String> get missing;

  @BuiltValueField(wireName: r'complete')
  bool get complete;

  RecruitmentRequisitionChecklistDto._();

  factory RecruitmentRequisitionChecklistDto([
    void updates(RecruitmentRequisitionChecklistDtoBuilder b),
  ]) = _$RecruitmentRequisitionChecklistDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecruitmentRequisitionChecklistDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecruitmentRequisitionChecklistDto> get serializer =>
      _$RecruitmentRequisitionChecklistDtoSerializer();
}

class _$RecruitmentRequisitionChecklistDtoSerializer
    implements PrimitiveSerializer<RecruitmentRequisitionChecklistDto> {
  @override
  final Iterable<Type> types = const [
    RecruitmentRequisitionChecklistDto,
    _$RecruitmentRequisitionChecklistDto,
  ];

  @override
  final String wireName = r'RecruitmentRequisitionChecklistDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecruitmentRequisitionChecklistDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'requisition_id';
    yield serializers.serialize(
      object.requisitionId,
      specifiedType: const FullType(String),
    );
    yield r'revision';
    yield serializers.serialize(
      object.revision,
      specifiedType: const FullType(num),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        RecruitmentRequisitionChecklistDtoStatusEnum,
      ),
    );
    yield r'missing';
    yield serializers.serialize(
      object.missing,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'complete';
    yield serializers.serialize(
      object.complete,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecruitmentRequisitionChecklistDto object, {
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
    required RecruitmentRequisitionChecklistDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'requisition_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.requisitionId = valueDes;
          break;
        case r'revision':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.revision = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecruitmentRequisitionChecklistDtoStatusEnum,
                    ),
                  )
                  as RecruitmentRequisitionChecklistDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'missing':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.missing.replace(valueDes);
          break;
        case r'complete':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.complete = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecruitmentRequisitionChecklistDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecruitmentRequisitionChecklistDtoBuilder();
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

class RecruitmentRequisitionChecklistDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'draft')
  static const RecruitmentRequisitionChecklistDtoStatusEnum draft =
      _$recruitmentRequisitionChecklistDtoStatusEnum_draft;
  @BuiltValueEnumConst(wireName: r'published')
  static const RecruitmentRequisitionChecklistDtoStatusEnum published =
      _$recruitmentRequisitionChecklistDtoStatusEnum_published;
  @BuiltValueEnumConst(wireName: r'superseded')
  static const RecruitmentRequisitionChecklistDtoStatusEnum superseded =
      _$recruitmentRequisitionChecklistDtoStatusEnum_superseded;
  @BuiltValueEnumConst(wireName: r'closed')
  static const RecruitmentRequisitionChecklistDtoStatusEnum closed =
      _$recruitmentRequisitionChecklistDtoStatusEnum_closed;

  static Serializer<RecruitmentRequisitionChecklistDtoStatusEnum>
  get serializer => _$recruitmentRequisitionChecklistDtoStatusEnumSerializer;

  const RecruitmentRequisitionChecklistDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<RecruitmentRequisitionChecklistDtoStatusEnum> get values =>
      _$recruitmentRequisitionChecklistDtoStatusEnumValues;
  static RecruitmentRequisitionChecklistDtoStatusEnum valueOf(String name) =>
      _$recruitmentRequisitionChecklistDtoStatusEnumValueOf(name);
}
