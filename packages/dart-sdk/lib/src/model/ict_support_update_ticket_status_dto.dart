//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/ict_ticket_status.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'ict_support_update_ticket_status_dto.g.dart';

/// IctSupportUpdateTicketStatusDto
///
/// Properties:
/// * [intentId] - Client intent id for this change
/// * [status]
/// * [version] - Ticket version the caller last read (compare-and-set)
/// * [resolutionNote] - Resolution note; screened and redacted like the description
/// * [evidenceRef] - Opaque evidence reference. Without it closure records \"resolved locally, no provider effect evidenced\".
@BuiltValue()
abstract class IctSupportUpdateTicketStatusDto
    implements
        Built<
          IctSupportUpdateTicketStatusDto,
          IctSupportUpdateTicketStatusDtoBuilder
        > {
  /// Client intent id for this change
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'status')
  IctTicketStatus get status;
  // enum statusEnum {  open,  in_progress,  resolved,  closed,  };

  /// Ticket version the caller last read (compare-and-set)
  @BuiltValueField(wireName: r'version')
  int get version;

  /// Resolution note; screened and redacted like the description
  @BuiltValueField(wireName: r'resolution_note')
  String? get resolutionNote;

  /// Opaque evidence reference. Without it closure records \"resolved locally, no provider effect evidenced\".
  @BuiltValueField(wireName: r'evidence_ref')
  String? get evidenceRef;

  IctSupportUpdateTicketStatusDto._();

  factory IctSupportUpdateTicketStatusDto([
    void updates(IctSupportUpdateTicketStatusDtoBuilder b),
  ]) = _$IctSupportUpdateTicketStatusDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IctSupportUpdateTicketStatusDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IctSupportUpdateTicketStatusDto> get serializer =>
      _$IctSupportUpdateTicketStatusDtoSerializer();
}

class _$IctSupportUpdateTicketStatusDtoSerializer
    implements PrimitiveSerializer<IctSupportUpdateTicketStatusDto> {
  @override
  final Iterable<Type> types = const [
    IctSupportUpdateTicketStatusDto,
    _$IctSupportUpdateTicketStatusDto,
  ];

  @override
  final String wireName = r'IctSupportUpdateTicketStatusDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IctSupportUpdateTicketStatusDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(IctTicketStatus),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(int),
    );
    if (object.resolutionNote != null) {
      yield r'resolution_note';
      yield serializers.serialize(
        object.resolutionNote,
        specifiedType: const FullType(String),
      );
    }
    if (object.evidenceRef != null) {
      yield r'evidence_ref';
      yield serializers.serialize(
        object.evidenceRef,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    IctSupportUpdateTicketStatusDto object, {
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
    required IctSupportUpdateTicketStatusDtoBuilder result,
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
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(IctTicketStatus),
                  )
                  as IctTicketStatus;
          result.status = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.version = valueDes;
          break;
        case r'resolution_note':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.resolutionNote = valueDes;
          break;
        case r'evidence_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IctSupportUpdateTicketStatusDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IctSupportUpdateTicketStatusDtoBuilder();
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
