//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'hired_staff_record_dto.g.dart';

/// HiredStaffRecordDto
///
/// Properties:
/// * [staffId]
/// * [userId]
/// * [organizationId]
/// * [accessGranted] - A hire grants nothing (FR-013)
@BuiltValue()
abstract class HiredStaffRecordDto
    implements Built<HiredStaffRecordDto, HiredStaffRecordDtoBuilder> {
  @BuiltValueField(wireName: r'staffId')
  String get staffId;

  @BuiltValueField(wireName: r'userId')
  String get userId;

  @BuiltValueField(wireName: r'organizationId')
  String get organizationId;

  /// A hire grants nothing (FR-013)
  @BuiltValueField(wireName: r'accessGranted')
  bool get accessGranted;

  HiredStaffRecordDto._();

  factory HiredStaffRecordDto([void updates(HiredStaffRecordDtoBuilder b)]) =
      _$HiredStaffRecordDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(HiredStaffRecordDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<HiredStaffRecordDto> get serializer =>
      _$HiredStaffRecordDtoSerializer();
}

class _$HiredStaffRecordDtoSerializer
    implements PrimitiveSerializer<HiredStaffRecordDto> {
  @override
  final Iterable<Type> types = const [
    HiredStaffRecordDto,
    _$HiredStaffRecordDto
  ];

  @override
  final String wireName = r'HiredStaffRecordDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    HiredStaffRecordDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'staffId';
    yield serializers.serialize(
      object.staffId,
      specifiedType: const FullType(String),
    );
    yield r'userId';
    yield serializers.serialize(
      object.userId,
      specifiedType: const FullType(String),
    );
    yield r'organizationId';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'accessGranted';
    yield serializers.serialize(
      object.accessGranted,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    HiredStaffRecordDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required HiredStaffRecordDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'staffId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.staffId = valueDes;
          break;
        case r'userId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.userId = valueDes;
          break;
        case r'organizationId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'accessGranted':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.accessGranted = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  HiredStaffRecordDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = HiredStaffRecordDtoBuilder();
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
