//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tertiary_attendance_nfc_signal_verdict_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_attendance_nfc_batch_view_dto.g.dart';

/// TertiaryAttendanceNfcBatchViewDto
///
/// Properties:
/// * [batchId]
/// * [readerId]
/// * [sessionId]
/// * [code]
/// * [signals] - Ordered by device sequence
@BuiltValue()
abstract class TertiaryAttendanceNfcBatchViewDto
    implements
        Built<
          TertiaryAttendanceNfcBatchViewDto,
          TertiaryAttendanceNfcBatchViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'batch_id')
  String get batchId;

  @BuiltValueField(wireName: r'reader_id')
  String get readerId;

  @BuiltValueField(wireName: r'session_id')
  String get sessionId;

  @BuiltValueField(wireName: r'code')
  String? get code;

  /// Ordered by device sequence
  @BuiltValueField(wireName: r'signals')
  BuiltList<TertiaryAttendanceNfcSignalVerdictDto> get signals;

  TertiaryAttendanceNfcBatchViewDto._();

  factory TertiaryAttendanceNfcBatchViewDto([
    void updates(TertiaryAttendanceNfcBatchViewDtoBuilder b),
  ]) = _$TertiaryAttendanceNfcBatchViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryAttendanceNfcBatchViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryAttendanceNfcBatchViewDto> get serializer =>
      _$TertiaryAttendanceNfcBatchViewDtoSerializer();
}

class _$TertiaryAttendanceNfcBatchViewDtoSerializer
    implements PrimitiveSerializer<TertiaryAttendanceNfcBatchViewDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryAttendanceNfcBatchViewDto,
    _$TertiaryAttendanceNfcBatchViewDto,
  ];

  @override
  final String wireName = r'TertiaryAttendanceNfcBatchViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryAttendanceNfcBatchViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'batch_id';
    yield serializers.serialize(
      object.batchId,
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
    yield r'code';
    yield object.code == null
        ? null
        : serializers.serialize(
            object.code,
            specifiedType: const FullType.nullable(String),
          );
    yield r'signals';
    yield serializers.serialize(
      object.signals,
      specifiedType: const FullType(BuiltList, [
        FullType(TertiaryAttendanceNfcSignalVerdictDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryAttendanceNfcBatchViewDto object, {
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
    required TertiaryAttendanceNfcBatchViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'batch_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.batchId = valueDes;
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
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.code = valueDes;
          break;
        case r'signals':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TertiaryAttendanceNfcSignalVerdictDto),
                    ]),
                  )
                  as BuiltList<TertiaryAttendanceNfcSignalVerdictDto>;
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
  TertiaryAttendanceNfcBatchViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryAttendanceNfcBatchViewDtoBuilder();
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
