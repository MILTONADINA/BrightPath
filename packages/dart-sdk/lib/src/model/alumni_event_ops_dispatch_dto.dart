//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_event_ops_dispatch_dto.g.dart';

/// AlumniEventOpsDispatchDto
///
/// Properties:
/// * [intentId] - Logical mutation id (replay returns the committed fact)
/// * [organizationId] - Leaf school (ADR-006)
/// * [publicationId] - Publication whose queued invitations are dispatched
@BuiltValue()
abstract class AlumniEventOpsDispatchDto
    implements
        Built<AlumniEventOpsDispatchDto, AlumniEventOpsDispatchDtoBuilder> {
  /// Logical mutation id (replay returns the committed fact)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Leaf school (ADR-006)
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Publication whose queued invitations are dispatched
  @BuiltValueField(wireName: r'publication_id')
  String get publicationId;

  AlumniEventOpsDispatchDto._();

  factory AlumniEventOpsDispatchDto([
    void updates(AlumniEventOpsDispatchDtoBuilder b),
  ]) = _$AlumniEventOpsDispatchDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEventOpsDispatchDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEventOpsDispatchDto> get serializer =>
      _$AlumniEventOpsDispatchDtoSerializer();
}

class _$AlumniEventOpsDispatchDtoSerializer
    implements PrimitiveSerializer<AlumniEventOpsDispatchDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEventOpsDispatchDto,
    _$AlumniEventOpsDispatchDto,
  ];

  @override
  final String wireName = r'AlumniEventOpsDispatchDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEventOpsDispatchDto object, {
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
    yield r'publication_id';
    yield serializers.serialize(
      object.publicationId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEventOpsDispatchDto object, {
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
    required AlumniEventOpsDispatchDtoBuilder result,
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
        case r'publication_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.publicationId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniEventOpsDispatchDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEventOpsDispatchDtoBuilder();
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
