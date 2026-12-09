//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_graduation_attendance_version_dto.g.dart';

/// TertiaryGraduationAttendanceVersionDto
///
/// Properties:
/// * [id]
/// * [versionNo]
/// * [status]
/// * [correctionReason]
/// * [supersedesId]
/// * [createdAt]
@BuiltValue()
abstract class TertiaryGraduationAttendanceVersionDto
    implements
        Built<
          TertiaryGraduationAttendanceVersionDto,
          TertiaryGraduationAttendanceVersionDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'status')
  TertiaryGraduationAttendanceVersionDtoStatusEnum get status;
  // enum statusEnum {  PRESENT,  NOT_PRESENT,  };

  @BuiltValueField(wireName: r'correction_reason')
  String? get correctionReason;

  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  TertiaryGraduationAttendanceVersionDto._();

  factory TertiaryGraduationAttendanceVersionDto([
    void updates(TertiaryGraduationAttendanceVersionDtoBuilder b),
  ]) = _$TertiaryGraduationAttendanceVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryGraduationAttendanceVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryGraduationAttendanceVersionDto> get serializer =>
      _$TertiaryGraduationAttendanceVersionDtoSerializer();
}

class _$TertiaryGraduationAttendanceVersionDtoSerializer
    implements PrimitiveSerializer<TertiaryGraduationAttendanceVersionDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryGraduationAttendanceVersionDto,
    _$TertiaryGraduationAttendanceVersionDto,
  ];

  @override
  final String wireName = r'TertiaryGraduationAttendanceVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryGraduationAttendanceVersionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        TertiaryGraduationAttendanceVersionDtoStatusEnum,
      ),
    );
    yield r'correction_reason';
    yield object.correctionReason == null
        ? null
        : serializers.serialize(
            object.correctionReason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'supersedes_id';
    yield object.supersedesId == null
        ? null
        : serializers.serialize(
            object.supersedesId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryGraduationAttendanceVersionDto object, {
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
    required TertiaryGraduationAttendanceVersionDtoBuilder result,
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
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryGraduationAttendanceVersionDtoStatusEnum,
                    ),
                  )
                  as TertiaryGraduationAttendanceVersionDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'correction_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.correctionReason = valueDes;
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
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryGraduationAttendanceVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryGraduationAttendanceVersionDtoBuilder();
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

class TertiaryGraduationAttendanceVersionDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PRESENT')
  static const TertiaryGraduationAttendanceVersionDtoStatusEnum PRESENT =
      _$tertiaryGraduationAttendanceVersionDtoStatusEnum_PRESENT;
  @BuiltValueEnumConst(wireName: r'NOT_PRESENT')
  static const TertiaryGraduationAttendanceVersionDtoStatusEnum NOT_PRESENT =
      _$tertiaryGraduationAttendanceVersionDtoStatusEnum_NOT_PRESENT;

  static Serializer<TertiaryGraduationAttendanceVersionDtoStatusEnum>
  get serializer =>
      _$tertiaryGraduationAttendanceVersionDtoStatusEnumSerializer;

  const TertiaryGraduationAttendanceVersionDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<TertiaryGraduationAttendanceVersionDtoStatusEnum>
  get values => _$tertiaryGraduationAttendanceVersionDtoStatusEnumValues;
  static TertiaryGraduationAttendanceVersionDtoStatusEnum valueOf(
    String name,
  ) => _$tertiaryGraduationAttendanceVersionDtoStatusEnumValueOf(name);
}
