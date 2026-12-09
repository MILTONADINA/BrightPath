//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_recruitment_appeal_dto.g.dart';

/// RecordRecruitmentAppealDto
///
/// Properties:
/// * [intentId] - Client intent id; a replay returns the same appeal.
/// * [kind]
/// * [statement]
@BuiltValue()
abstract class RecordRecruitmentAppealDto
    implements
        Built<RecordRecruitmentAppealDto, RecordRecruitmentAppealDtoBuilder> {
  /// Client intent id; a replay returns the same appeal.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'kind')
  RecordRecruitmentAppealDtoKindEnum get kind;
  // enum kindEnum {  appeal,  correction,  };

  @BuiltValueField(wireName: r'statement')
  String get statement;

  RecordRecruitmentAppealDto._();

  factory RecordRecruitmentAppealDto([
    void updates(RecordRecruitmentAppealDtoBuilder b),
  ]) = _$RecordRecruitmentAppealDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordRecruitmentAppealDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordRecruitmentAppealDto> get serializer =>
      _$RecordRecruitmentAppealDtoSerializer();
}

class _$RecordRecruitmentAppealDtoSerializer
    implements PrimitiveSerializer<RecordRecruitmentAppealDto> {
  @override
  final Iterable<Type> types = const [
    RecordRecruitmentAppealDto,
    _$RecordRecruitmentAppealDto,
  ];

  @override
  final String wireName = r'RecordRecruitmentAppealDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordRecruitmentAppealDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(RecordRecruitmentAppealDtoKindEnum),
    );
    yield r'statement';
    yield serializers.serialize(
      object.statement,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordRecruitmentAppealDto object, {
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
    required RecordRecruitmentAppealDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordRecruitmentAppealDtoKindEnum,
                    ),
                  )
                  as RecordRecruitmentAppealDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'statement':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.statement = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordRecruitmentAppealDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordRecruitmentAppealDtoBuilder();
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

class RecordRecruitmentAppealDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'appeal')
  static const RecordRecruitmentAppealDtoKindEnum appeal =
      _$recordRecruitmentAppealDtoKindEnum_appeal;
  @BuiltValueEnumConst(wireName: r'correction')
  static const RecordRecruitmentAppealDtoKindEnum correction =
      _$recordRecruitmentAppealDtoKindEnum_correction;

  static Serializer<RecordRecruitmentAppealDtoKindEnum> get serializer =>
      _$recordRecruitmentAppealDtoKindEnumSerializer;

  const RecordRecruitmentAppealDtoKindEnum._(String name) : super(name);

  static BuiltSet<RecordRecruitmentAppealDtoKindEnum> get values =>
      _$recordRecruitmentAppealDtoKindEnumValues;
  static RecordRecruitmentAppealDtoKindEnum valueOf(String name) =>
      _$recordRecruitmentAppealDtoKindEnumValueOf(name);
}
