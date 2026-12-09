//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_placement_supervisor_evidence_dto.g.dart';

/// TvetPlacementSupervisorEvidenceDto
///
/// Properties:
/// * [id]
/// * [entryVersion]
/// * [purpose]
/// * [scanState] - quarantined evidence never satisfies minimum evidence; storage paths are not disclosed
@BuiltValue()
abstract class TvetPlacementSupervisorEvidenceDto
    implements
        Built<
          TvetPlacementSupervisorEvidenceDto,
          TvetPlacementSupervisorEvidenceDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'entry_version')
  num get entryVersion;

  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  /// quarantined evidence never satisfies minimum evidence; storage paths are not disclosed
  @BuiltValueField(wireName: r'scan_state')
  String get scanState;

  TvetPlacementSupervisorEvidenceDto._();

  factory TvetPlacementSupervisorEvidenceDto([
    void updates(TvetPlacementSupervisorEvidenceDtoBuilder b),
  ]) = _$TvetPlacementSupervisorEvidenceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetPlacementSupervisorEvidenceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetPlacementSupervisorEvidenceDto> get serializer =>
      _$TvetPlacementSupervisorEvidenceDtoSerializer();
}

class _$TvetPlacementSupervisorEvidenceDtoSerializer
    implements PrimitiveSerializer<TvetPlacementSupervisorEvidenceDto> {
  @override
  final Iterable<Type> types = const [
    TvetPlacementSupervisorEvidenceDto,
    _$TvetPlacementSupervisorEvidenceDto,
  ];

  @override
  final String wireName = r'TvetPlacementSupervisorEvidenceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetPlacementSupervisorEvidenceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'entry_version';
    yield serializers.serialize(
      object.entryVersion,
      specifiedType: const FullType(num),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(String),
    );
    yield r'scan_state';
    yield serializers.serialize(
      object.scanState,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetPlacementSupervisorEvidenceDto object, {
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
    required TvetPlacementSupervisorEvidenceDtoBuilder result,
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
        case r'entry_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.entryVersion = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purpose = valueDes;
          break;
        case r'scan_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.scanState = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetPlacementSupervisorEvidenceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetPlacementSupervisorEvidenceDtoBuilder();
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
