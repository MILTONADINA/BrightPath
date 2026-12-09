//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_event_ops_disclosure_permissions_dto.g.dart';

/// AlumniEventOpsDisclosurePermissionsDto
///
/// Properties:
/// * [media] - Participation never grants media publication
/// * [feedback] - Participation never grants feedback collection
/// * [messaging] - Participation never grants messaging
@BuiltValue()
abstract class AlumniEventOpsDisclosurePermissionsDto
    implements
        Built<
          AlumniEventOpsDisclosurePermissionsDto,
          AlumniEventOpsDisclosurePermissionsDtoBuilder
        > {
  /// Participation never grants media publication
  @BuiltValueField(wireName: r'media')
  bool get media;

  /// Participation never grants feedback collection
  @BuiltValueField(wireName: r'feedback')
  bool get feedback;

  /// Participation never grants messaging
  @BuiltValueField(wireName: r'messaging')
  bool get messaging;

  AlumniEventOpsDisclosurePermissionsDto._();

  factory AlumniEventOpsDisclosurePermissionsDto([
    void updates(AlumniEventOpsDisclosurePermissionsDtoBuilder b),
  ]) = _$AlumniEventOpsDisclosurePermissionsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEventOpsDisclosurePermissionsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEventOpsDisclosurePermissionsDto> get serializer =>
      _$AlumniEventOpsDisclosurePermissionsDtoSerializer();
}

class _$AlumniEventOpsDisclosurePermissionsDtoSerializer
    implements PrimitiveSerializer<AlumniEventOpsDisclosurePermissionsDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEventOpsDisclosurePermissionsDto,
    _$AlumniEventOpsDisclosurePermissionsDto,
  ];

  @override
  final String wireName = r'AlumniEventOpsDisclosurePermissionsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEventOpsDisclosurePermissionsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'media';
    yield serializers.serialize(
      object.media,
      specifiedType: const FullType(bool),
    );
    yield r'feedback';
    yield serializers.serialize(
      object.feedback,
      specifiedType: const FullType(bool),
    );
    yield r'messaging';
    yield serializers.serialize(
      object.messaging,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEventOpsDisclosurePermissionsDto object, {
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
    required AlumniEventOpsDisclosurePermissionsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'media':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.media = valueDes;
          break;
        case r'feedback':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.feedback = valueDes;
          break;
        case r'messaging':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.messaging = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniEventOpsDisclosurePermissionsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEventOpsDisclosurePermissionsDtoBuilder();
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
