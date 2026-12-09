//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_reservation_policy_version_view.g.dart';

/// LibraryReservationPolicyVersionView
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [version]
/// * [holdHours]
/// * [publishedBy]
/// * [publishedAt]
@BuiltValue()
abstract class LibraryReservationPolicyVersionView
    implements
        Built<
          LibraryReservationPolicyVersionView,
          LibraryReservationPolicyVersionViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'version')
  int get version;

  @BuiltValueField(wireName: r'hold_hours')
  int get holdHours;

  @BuiltValueField(wireName: r'published_by')
  String get publishedBy;

  @BuiltValueField(wireName: r'published_at')
  DateTime get publishedAt;

  LibraryReservationPolicyVersionView._();

  factory LibraryReservationPolicyVersionView([
    void updates(LibraryReservationPolicyVersionViewBuilder b),
  ]) = _$LibraryReservationPolicyVersionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryReservationPolicyVersionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryReservationPolicyVersionView> get serializer =>
      _$LibraryReservationPolicyVersionViewSerializer();
}

class _$LibraryReservationPolicyVersionViewSerializer
    implements PrimitiveSerializer<LibraryReservationPolicyVersionView> {
  @override
  final Iterable<Type> types = const [
    LibraryReservationPolicyVersionView,
    _$LibraryReservationPolicyVersionView,
  ];

  @override
  final String wireName = r'LibraryReservationPolicyVersionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryReservationPolicyVersionView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(int),
    );
    yield r'hold_hours';
    yield serializers.serialize(
      object.holdHours,
      specifiedType: const FullType(int),
    );
    yield r'published_by';
    yield serializers.serialize(
      object.publishedBy,
      specifiedType: const FullType(String),
    );
    yield r'published_at';
    yield serializers.serialize(
      object.publishedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LibraryReservationPolicyVersionView object, {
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
    required LibraryReservationPolicyVersionViewBuilder result,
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
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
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
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.version = valueDes;
          break;
        case r'hold_hours':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.holdHours = valueDes;
          break;
        case r'published_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.publishedBy = valueDes;
          break;
        case r'published_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.publishedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LibraryReservationPolicyVersionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryReservationPolicyVersionViewBuilder();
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
