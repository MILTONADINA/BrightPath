//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/attendance_policy_configuration_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'attendance_policy_view_dto.g.dart';

/// AttendancePolicyViewDto
///
/// Properties:
/// * [id]
/// * [versionNo]
/// * [status]
/// * [configuration]
/// * [publishedBy]
/// * [publishedAt]
/// * [createdAt]
@BuiltValue()
abstract class AttendancePolicyViewDto
    implements Built<AttendancePolicyViewDto, AttendancePolicyViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'status')
  AttendancePolicyViewDtoStatusEnum get status;
  // enum statusEnum {  draft,  published,  superseded,  };

  @BuiltValueField(wireName: r'configuration')
  AttendancePolicyConfigurationDto? get configuration;

  @BuiltValueField(wireName: r'published_by')
  String? get publishedBy;

  @BuiltValueField(wireName: r'published_at')
  DateTime? get publishedAt;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  AttendancePolicyViewDto._();

  factory AttendancePolicyViewDto([
    void updates(AttendancePolicyViewDtoBuilder b),
  ]) = _$AttendancePolicyViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AttendancePolicyViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AttendancePolicyViewDto> get serializer =>
      _$AttendancePolicyViewDtoSerializer();
}

class _$AttendancePolicyViewDtoSerializer
    implements PrimitiveSerializer<AttendancePolicyViewDto> {
  @override
  final Iterable<Type> types = const [
    AttendancePolicyViewDto,
    _$AttendancePolicyViewDto,
  ];

  @override
  final String wireName = r'AttendancePolicyViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AttendancePolicyViewDto object, {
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
      specifiedType: const FullType(AttendancePolicyViewDtoStatusEnum),
    );
    yield r'configuration';
    yield object.configuration == null
        ? null
        : serializers.serialize(
            object.configuration,
            specifiedType: const FullType.nullable(
              AttendancePolicyConfigurationDto,
            ),
          );
    yield r'published_by';
    yield object.publishedBy == null
        ? null
        : serializers.serialize(
            object.publishedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'published_at';
    yield object.publishedAt == null
        ? null
        : serializers.serialize(
            object.publishedAt,
            specifiedType: const FullType.nullable(DateTime),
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
    AttendancePolicyViewDto object, {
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
    required AttendancePolicyViewDtoBuilder result,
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
                      AttendancePolicyViewDtoStatusEnum,
                    ),
                  )
                  as AttendancePolicyViewDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'configuration':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      AttendancePolicyConfigurationDto,
                    ),
                  )
                  as AttendancePolicyConfigurationDto?;
          if (valueDes == null) continue;
          result.configuration.replace(valueDes);
          break;
        case r'published_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.publishedBy = valueDes;
          break;
        case r'published_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.publishedAt = valueDes;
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
  AttendancePolicyViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AttendancePolicyViewDtoBuilder();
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

class AttendancePolicyViewDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'draft')
  static const AttendancePolicyViewDtoStatusEnum draft =
      _$attendancePolicyViewDtoStatusEnum_draft;
  @BuiltValueEnumConst(wireName: r'published')
  static const AttendancePolicyViewDtoStatusEnum published =
      _$attendancePolicyViewDtoStatusEnum_published;
  @BuiltValueEnumConst(wireName: r'superseded')
  static const AttendancePolicyViewDtoStatusEnum superseded =
      _$attendancePolicyViewDtoStatusEnum_superseded;

  static Serializer<AttendancePolicyViewDtoStatusEnum> get serializer =>
      _$attendancePolicyViewDtoStatusEnumSerializer;

  const AttendancePolicyViewDtoStatusEnum._(String name) : super(name);

  static BuiltSet<AttendancePolicyViewDtoStatusEnum> get values =>
      _$attendancePolicyViewDtoStatusEnumValues;
  static AttendancePolicyViewDtoStatusEnum valueOf(String name) =>
      _$attendancePolicyViewDtoStatusEnumValueOf(name);
}
