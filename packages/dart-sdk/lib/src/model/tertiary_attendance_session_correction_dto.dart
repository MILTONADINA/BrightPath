//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_attendance_session_correction_dto.g.dart';

/// TertiaryAttendanceSessionCorrectionDto
///
/// Properties:
/// * [intentId] - Client intent bound to the Idempotency-Key
/// * [organizationId] - ADR-006 school leaf
/// * [toState]
/// * [reason]
@BuiltValue()
abstract class TertiaryAttendanceSessionCorrectionDto
    implements
        Built<
          TertiaryAttendanceSessionCorrectionDto,
          TertiaryAttendanceSessionCorrectionDtoBuilder
        > {
  /// Client intent bound to the Idempotency-Key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// ADR-006 school leaf
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'to_state')
  TertiaryAttendanceSessionCorrectionDtoToStateEnum get toState;
  // enum toStateEnum {  draft,  published,  completed,  cancelled,  corrected,  };

  @BuiltValueField(wireName: r'reason')
  String get reason;

  TertiaryAttendanceSessionCorrectionDto._();

  factory TertiaryAttendanceSessionCorrectionDto([
    void updates(TertiaryAttendanceSessionCorrectionDtoBuilder b),
  ]) = _$TertiaryAttendanceSessionCorrectionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryAttendanceSessionCorrectionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryAttendanceSessionCorrectionDto> get serializer =>
      _$TertiaryAttendanceSessionCorrectionDtoSerializer();
}

class _$TertiaryAttendanceSessionCorrectionDtoSerializer
    implements PrimitiveSerializer<TertiaryAttendanceSessionCorrectionDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryAttendanceSessionCorrectionDto,
    _$TertiaryAttendanceSessionCorrectionDto,
  ];

  @override
  final String wireName = r'TertiaryAttendanceSessionCorrectionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryAttendanceSessionCorrectionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'to_state';
    yield serializers.serialize(
      object.toState,
      specifiedType: const FullType(
        TertiaryAttendanceSessionCorrectionDtoToStateEnum,
      ),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryAttendanceSessionCorrectionDto object, {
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
    required TertiaryAttendanceSessionCorrectionDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'to_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryAttendanceSessionCorrectionDtoToStateEnum,
                    ),
                  )
                  as TertiaryAttendanceSessionCorrectionDtoToStateEnum;
          result.toState = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryAttendanceSessionCorrectionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryAttendanceSessionCorrectionDtoBuilder();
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

class TertiaryAttendanceSessionCorrectionDtoToStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'draft')
  static const TertiaryAttendanceSessionCorrectionDtoToStateEnum draft =
      _$tertiaryAttendanceSessionCorrectionDtoToStateEnum_draft;
  @BuiltValueEnumConst(wireName: r'published')
  static const TertiaryAttendanceSessionCorrectionDtoToStateEnum published =
      _$tertiaryAttendanceSessionCorrectionDtoToStateEnum_published;
  @BuiltValueEnumConst(wireName: r'completed')
  static const TertiaryAttendanceSessionCorrectionDtoToStateEnum completed =
      _$tertiaryAttendanceSessionCorrectionDtoToStateEnum_completed;
  @BuiltValueEnumConst(wireName: r'cancelled')
  static const TertiaryAttendanceSessionCorrectionDtoToStateEnum cancelled =
      _$tertiaryAttendanceSessionCorrectionDtoToStateEnum_cancelled;
  @BuiltValueEnumConst(wireName: r'corrected')
  static const TertiaryAttendanceSessionCorrectionDtoToStateEnum corrected =
      _$tertiaryAttendanceSessionCorrectionDtoToStateEnum_corrected;

  static Serializer<TertiaryAttendanceSessionCorrectionDtoToStateEnum>
  get serializer =>
      _$tertiaryAttendanceSessionCorrectionDtoToStateEnumSerializer;

  const TertiaryAttendanceSessionCorrectionDtoToStateEnum._(String name)
    : super(name);

  static BuiltSet<TertiaryAttendanceSessionCorrectionDtoToStateEnum>
  get values => _$tertiaryAttendanceSessionCorrectionDtoToStateEnumValues;
  static TertiaryAttendanceSessionCorrectionDtoToStateEnum valueOf(
    String name,
  ) => _$tertiaryAttendanceSessionCorrectionDtoToStateEnumValueOf(name);
}
