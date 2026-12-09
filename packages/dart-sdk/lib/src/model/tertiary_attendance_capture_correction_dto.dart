//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_attendance_capture_correction_dto.g.dart';

/// TertiaryAttendanceCaptureCorrectionDto
///
/// Properties:
/// * [organizationId] - ADR-006 leaf school of the record
/// * [state]
/// * [baseVersion] - Record version being superseded
/// * [reason] - Mandatory, attributable correction reason
/// * [intentId]
@BuiltValue()
abstract class TertiaryAttendanceCaptureCorrectionDto
    implements
        Built<
          TertiaryAttendanceCaptureCorrectionDto,
          TertiaryAttendanceCaptureCorrectionDtoBuilder
        > {
  /// ADR-006 leaf school of the record
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'state')
  TertiaryAttendanceCaptureCorrectionDtoStateEnum get state;
  // enum stateEnum {  present,  absent,  late,  excused,  };

  /// Record version being superseded
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  /// Mandatory, attributable correction reason
  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  TertiaryAttendanceCaptureCorrectionDto._();

  factory TertiaryAttendanceCaptureCorrectionDto([
    void updates(TertiaryAttendanceCaptureCorrectionDtoBuilder b),
  ]) = _$TertiaryAttendanceCaptureCorrectionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryAttendanceCaptureCorrectionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryAttendanceCaptureCorrectionDto> get serializer =>
      _$TertiaryAttendanceCaptureCorrectionDtoSerializer();
}

class _$TertiaryAttendanceCaptureCorrectionDtoSerializer
    implements PrimitiveSerializer<TertiaryAttendanceCaptureCorrectionDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryAttendanceCaptureCorrectionDto,
    _$TertiaryAttendanceCaptureCorrectionDto,
  ];

  @override
  final String wireName = r'TertiaryAttendanceCaptureCorrectionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryAttendanceCaptureCorrectionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        TertiaryAttendanceCaptureCorrectionDtoStateEnum,
      ),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryAttendanceCaptureCorrectionDto object, {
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
    required TertiaryAttendanceCaptureCorrectionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryAttendanceCaptureCorrectionDtoStateEnum,
                    ),
                  )
                  as TertiaryAttendanceCaptureCorrectionDtoStateEnum;
          result.state = valueDes;
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryAttendanceCaptureCorrectionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryAttendanceCaptureCorrectionDtoBuilder();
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

class TertiaryAttendanceCaptureCorrectionDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'present')
  static const TertiaryAttendanceCaptureCorrectionDtoStateEnum present =
      _$tertiaryAttendanceCaptureCorrectionDtoStateEnum_present;
  @BuiltValueEnumConst(wireName: r'absent')
  static const TertiaryAttendanceCaptureCorrectionDtoStateEnum absent =
      _$tertiaryAttendanceCaptureCorrectionDtoStateEnum_absent;
  @BuiltValueEnumConst(wireName: r'late')
  static const TertiaryAttendanceCaptureCorrectionDtoStateEnum late_ =
      _$tertiaryAttendanceCaptureCorrectionDtoStateEnum_late_;
  @BuiltValueEnumConst(wireName: r'excused')
  static const TertiaryAttendanceCaptureCorrectionDtoStateEnum excused =
      _$tertiaryAttendanceCaptureCorrectionDtoStateEnum_excused;

  static Serializer<TertiaryAttendanceCaptureCorrectionDtoStateEnum>
  get serializer => _$tertiaryAttendanceCaptureCorrectionDtoStateEnumSerializer;

  const TertiaryAttendanceCaptureCorrectionDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<TertiaryAttendanceCaptureCorrectionDtoStateEnum> get values =>
      _$tertiaryAttendanceCaptureCorrectionDtoStateEnumValues;
  static TertiaryAttendanceCaptureCorrectionDtoStateEnum valueOf(String name) =>
      _$tertiaryAttendanceCaptureCorrectionDtoStateEnumValueOf(name);
}
