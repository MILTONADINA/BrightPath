//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/tertiary_graduation_restriction_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_graduation_clearance_dto.g.dart';

/// TertiaryGraduationClearanceDto
///
/// Properties:
/// * [id]
/// * [learnerRef]
/// * [kind]
/// * [status]
/// * [versionNo]
/// * [supersedesId]
/// * [supersededById]
/// * [recordedAt]
/// * [restriction]
@BuiltValue()
abstract class TertiaryGraduationClearanceDto
    implements
        Built<
          TertiaryGraduationClearanceDto,
          TertiaryGraduationClearanceDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'learner_ref')
  String get learnerRef;

  @BuiltValueField(wireName: r'kind')
  TertiaryGraduationClearanceDtoKindEnum get kind;
  // enum kindEnum {  debt,  library,  accommodation,  ceremony_logistics,  };

  @BuiltValueField(wireName: r'status')
  TertiaryGraduationClearanceDtoStatusEnum get status;
  // enum statusEnum {  OPEN,  CLEARED,  RESTRICTED,  };

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  @BuiltValueField(wireName: r'superseded_by_id')
  String? get supersededById;

  @BuiltValueField(wireName: r'recorded_at')
  DateTime get recordedAt;

  @BuiltValueField(wireName: r'restriction')
  TertiaryGraduationRestrictionDto? get restriction;

  TertiaryGraduationClearanceDto._();

  factory TertiaryGraduationClearanceDto([
    void updates(TertiaryGraduationClearanceDtoBuilder b),
  ]) = _$TertiaryGraduationClearanceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryGraduationClearanceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryGraduationClearanceDto> get serializer =>
      _$TertiaryGraduationClearanceDtoSerializer();
}

class _$TertiaryGraduationClearanceDtoSerializer
    implements PrimitiveSerializer<TertiaryGraduationClearanceDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryGraduationClearanceDto,
    _$TertiaryGraduationClearanceDto,
  ];

  @override
  final String wireName = r'TertiaryGraduationClearanceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryGraduationClearanceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'learner_ref';
    yield serializers.serialize(
      object.learnerRef,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(TertiaryGraduationClearanceDtoKindEnum),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(TertiaryGraduationClearanceDtoStatusEnum),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'supersedes_id';
    yield object.supersedesId == null
        ? null
        : serializers.serialize(
            object.supersedesId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'superseded_by_id';
    yield object.supersededById == null
        ? null
        : serializers.serialize(
            object.supersededById,
            specifiedType: const FullType.nullable(String),
          );
    yield r'recorded_at';
    yield serializers.serialize(
      object.recordedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'restriction';
    yield object.restriction == null
        ? null
        : serializers.serialize(
            object.restriction,
            specifiedType: const FullType.nullable(
              TertiaryGraduationRestrictionDto,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryGraduationClearanceDto object, {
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
    required TertiaryGraduationClearanceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'learner_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerRef = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryGraduationClearanceDtoKindEnum,
                    ),
                  )
                  as TertiaryGraduationClearanceDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryGraduationClearanceDtoStatusEnum,
                    ),
                  )
                  as TertiaryGraduationClearanceDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
          break;
        case r'supersedes_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supersedesId = valueDes;
          break;
        case r'superseded_by_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supersededById = valueDes;
          break;
        case r'recorded_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.recordedAt = valueDes;
          break;
        case r'restriction':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      TertiaryGraduationRestrictionDto,
                    ),
                  )
                  as TertiaryGraduationRestrictionDto?;
          if (valueDes == null) continue;
          result.restriction.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryGraduationClearanceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryGraduationClearanceDtoBuilder();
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

class TertiaryGraduationClearanceDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'debt')
  static const TertiaryGraduationClearanceDtoKindEnum debt =
      _$tertiaryGraduationClearanceDtoKindEnum_debt;
  @BuiltValueEnumConst(wireName: r'library')
  static const TertiaryGraduationClearanceDtoKindEnum library_ =
      _$tertiaryGraduationClearanceDtoKindEnum_library_;
  @BuiltValueEnumConst(wireName: r'accommodation')
  static const TertiaryGraduationClearanceDtoKindEnum accommodation =
      _$tertiaryGraduationClearanceDtoKindEnum_accommodation;
  @BuiltValueEnumConst(wireName: r'ceremony_logistics')
  static const TertiaryGraduationClearanceDtoKindEnum ceremonyLogistics =
      _$tertiaryGraduationClearanceDtoKindEnum_ceremonyLogistics;

  static Serializer<TertiaryGraduationClearanceDtoKindEnum> get serializer =>
      _$tertiaryGraduationClearanceDtoKindEnumSerializer;

  const TertiaryGraduationClearanceDtoKindEnum._(String name) : super(name);

  static BuiltSet<TertiaryGraduationClearanceDtoKindEnum> get values =>
      _$tertiaryGraduationClearanceDtoKindEnumValues;
  static TertiaryGraduationClearanceDtoKindEnum valueOf(String name) =>
      _$tertiaryGraduationClearanceDtoKindEnumValueOf(name);
}

class TertiaryGraduationClearanceDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'OPEN')
  static const TertiaryGraduationClearanceDtoStatusEnum OPEN =
      _$tertiaryGraduationClearanceDtoStatusEnum_OPEN;
  @BuiltValueEnumConst(wireName: r'CLEARED')
  static const TertiaryGraduationClearanceDtoStatusEnum CLEARED =
      _$tertiaryGraduationClearanceDtoStatusEnum_CLEARED;
  @BuiltValueEnumConst(wireName: r'RESTRICTED')
  static const TertiaryGraduationClearanceDtoStatusEnum RESTRICTED =
      _$tertiaryGraduationClearanceDtoStatusEnum_RESTRICTED;

  static Serializer<TertiaryGraduationClearanceDtoStatusEnum> get serializer =>
      _$tertiaryGraduationClearanceDtoStatusEnumSerializer;

  const TertiaryGraduationClearanceDtoStatusEnum._(String name) : super(name);

  static BuiltSet<TertiaryGraduationClearanceDtoStatusEnum> get values =>
      _$tertiaryGraduationClearanceDtoStatusEnumValues;
  static TertiaryGraduationClearanceDtoStatusEnum valueOf(String name) =>
      _$tertiaryGraduationClearanceDtoStatusEnumValueOf(name);
}
