//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/tertiary_attendance_nfc_signal_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_attendance_nfc_batch_submit_dto.g.dart';

/// TertiaryAttendanceNfcBatchSubmitDto
///
/// Properties:
/// * [intentId] - Client intent; a replay returns the same batch
/// * [organizationId]
/// * [readerId] - Registered, attested reader submitting the batch
/// * [sessionId]
/// * [tamperEvident] - Reader-reported tamper evidence for this batch
/// * [signals]
@BuiltValue()
abstract class TertiaryAttendanceNfcBatchSubmitDto
    implements
        Built<
          TertiaryAttendanceNfcBatchSubmitDto,
          TertiaryAttendanceNfcBatchSubmitDtoBuilder
        > {
  /// Client intent; a replay returns the same batch
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Registered, attested reader submitting the batch
  @BuiltValueField(wireName: r'reader_id')
  String get readerId;

  @BuiltValueField(wireName: r'session_id')
  String get sessionId;

  /// Reader-reported tamper evidence for this batch
  @BuiltValueField(wireName: r'tamper_evident')
  bool get tamperEvident;

  @BuiltValueField(wireName: r'signals')
  BuiltList<TertiaryAttendanceNfcSignalDto> get signals;

  TertiaryAttendanceNfcBatchSubmitDto._();

  factory TertiaryAttendanceNfcBatchSubmitDto([
    void updates(TertiaryAttendanceNfcBatchSubmitDtoBuilder b),
  ]) = _$TertiaryAttendanceNfcBatchSubmitDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryAttendanceNfcBatchSubmitDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryAttendanceNfcBatchSubmitDto> get serializer =>
      _$TertiaryAttendanceNfcBatchSubmitDtoSerializer();
}

class _$TertiaryAttendanceNfcBatchSubmitDtoSerializer
    implements PrimitiveSerializer<TertiaryAttendanceNfcBatchSubmitDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryAttendanceNfcBatchSubmitDto,
    _$TertiaryAttendanceNfcBatchSubmitDto,
  ];

  @override
  final String wireName = r'TertiaryAttendanceNfcBatchSubmitDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryAttendanceNfcBatchSubmitDto object, {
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
    yield r'reader_id';
    yield serializers.serialize(
      object.readerId,
      specifiedType: const FullType(String),
    );
    yield r'session_id';
    yield serializers.serialize(
      object.sessionId,
      specifiedType: const FullType(String),
    );
    yield r'tamper_evident';
    yield serializers.serialize(
      object.tamperEvident,
      specifiedType: const FullType(bool),
    );
    yield r'signals';
    yield serializers.serialize(
      object.signals,
      specifiedType: const FullType(BuiltList, [
        FullType(TertiaryAttendanceNfcSignalDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryAttendanceNfcBatchSubmitDto object, {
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
    required TertiaryAttendanceNfcBatchSubmitDtoBuilder result,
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
        case r'reader_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.readerId = valueDes;
          break;
        case r'session_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sessionId = valueDes;
          break;
        case r'tamper_evident':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.tamperEvident = valueDes;
          break;
        case r'signals':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TertiaryAttendanceNfcSignalDto),
                    ]),
                  )
                  as BuiltList<TertiaryAttendanceNfcSignalDto>;
          result.signals.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryAttendanceNfcBatchSubmitDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryAttendanceNfcBatchSubmitDtoBuilder();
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
