//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'domain_persistence_school_calendar_version_view.g.dart';

/// DomainPersistenceSchoolCalendarVersionView
///
/// Properties:
/// * [organizationId]
/// * [on_]
/// * [version] - Null when no version had started by this day
/// * [effectiveFrom]
@BuiltValue()
abstract class DomainPersistenceSchoolCalendarVersionView
    implements
        Built<
          DomainPersistenceSchoolCalendarVersionView,
          DomainPersistenceSchoolCalendarVersionViewBuilder
        > {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'on')
  Date get on_;

  /// Null when no version had started by this day
  @BuiltValueField(wireName: r'version')
  num? get version;

  @BuiltValueField(wireName: r'effective_from')
  Date? get effectiveFrom;

  DomainPersistenceSchoolCalendarVersionView._();

  factory DomainPersistenceSchoolCalendarVersionView([
    void updates(DomainPersistenceSchoolCalendarVersionViewBuilder b),
  ]) = _$DomainPersistenceSchoolCalendarVersionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DomainPersistenceSchoolCalendarVersionViewBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DomainPersistenceSchoolCalendarVersionView>
  get serializer => _$DomainPersistenceSchoolCalendarVersionViewSerializer();
}

class _$DomainPersistenceSchoolCalendarVersionViewSerializer
    implements PrimitiveSerializer<DomainPersistenceSchoolCalendarVersionView> {
  @override
  final Iterable<Type> types = const [
    DomainPersistenceSchoolCalendarVersionView,
    _$DomainPersistenceSchoolCalendarVersionView,
  ];

  @override
  final String wireName = r'DomainPersistenceSchoolCalendarVersionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DomainPersistenceSchoolCalendarVersionView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'on';
    yield serializers.serialize(
      object.on_,
      specifiedType: const FullType(Date),
    );
    yield r'version';
    yield object.version == null
        ? null
        : serializers.serialize(
            object.version,
            specifiedType: const FullType.nullable(num),
          );
    yield r'effective_from';
    yield object.effectiveFrom == null
        ? null
        : serializers.serialize(
            object.effectiveFrom,
            specifiedType: const FullType.nullable(Date),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    DomainPersistenceSchoolCalendarVersionView object, {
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
    required DomainPersistenceSchoolCalendarVersionViewBuilder result,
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
        case r'on':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.on_ = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.version = valueDes;
          break;
        case r'effective_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(Date),
                  )
                  as Date?;
          if (valueDes == null) continue;
          result.effectiveFrom = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DomainPersistenceSchoolCalendarVersionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DomainPersistenceSchoolCalendarVersionViewBuilder();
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
