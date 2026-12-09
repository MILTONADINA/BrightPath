//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_work_leave_term_version_dto.g.dart';

/// StaffWorkLeaveTermVersionDto
///
/// Properties:
/// * [id]
/// * [version]
/// * [effectiveFrom]
/// * [priorVersionId]
/// * [correctsVersionId]
/// * [noticeRequirement]
@BuiltValue()
abstract class StaffWorkLeaveTermVersionDto
    implements
        Built<
          StaffWorkLeaveTermVersionDto,
          StaffWorkLeaveTermVersionDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'effective_from')
  Date get effectiveFrom;

  @BuiltValueField(wireName: r'prior_version_id')
  String? get priorVersionId;

  @BuiltValueField(wireName: r'corrects_version_id')
  String? get correctsVersionId;

  @BuiltValueField(wireName: r'notice_requirement')
  String get noticeRequirement;

  StaffWorkLeaveTermVersionDto._();

  factory StaffWorkLeaveTermVersionDto([
    void updates(StaffWorkLeaveTermVersionDtoBuilder b),
  ]) = _$StaffWorkLeaveTermVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffWorkLeaveTermVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffWorkLeaveTermVersionDto> get serializer =>
      _$StaffWorkLeaveTermVersionDtoSerializer();
}

class _$StaffWorkLeaveTermVersionDtoSerializer
    implements PrimitiveSerializer<StaffWorkLeaveTermVersionDto> {
  @override
  final Iterable<Type> types = const [
    StaffWorkLeaveTermVersionDto,
    _$StaffWorkLeaveTermVersionDto,
  ];

  @override
  final String wireName = r'StaffWorkLeaveTermVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffWorkLeaveTermVersionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(Date),
    );
    yield r'prior_version_id';
    yield object.priorVersionId == null
        ? null
        : serializers.serialize(
            object.priorVersionId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'corrects_version_id';
    yield object.correctsVersionId == null
        ? null
        : serializers.serialize(
            object.correctsVersionId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'notice_requirement';
    yield serializers.serialize(
      object.noticeRequirement,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffWorkLeaveTermVersionDto object, {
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
    required StaffWorkLeaveTermVersionDtoBuilder result,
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
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'effective_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.effectiveFrom = valueDes;
          break;
        case r'prior_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.priorVersionId = valueDes;
          break;
        case r'corrects_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.correctsVersionId = valueDes;
          break;
        case r'notice_requirement':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.noticeRequirement = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StaffWorkLeaveTermVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffWorkLeaveTermVersionDtoBuilder();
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
